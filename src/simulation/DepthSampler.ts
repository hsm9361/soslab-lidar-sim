/**
 * MVP DepthSampler — classic CPU-readback approach.
 *
 * Per lidar tick:
 *   1. Render scene to a perspective RT using MeshDepthMaterial override.
 *   2. Read RGBA8-packed depth from renderer.readRenderTargetPixels.
 *   3. CPU-unproject each grid pixel through the lidar's inverse VP into world space.
 *   4. Write world positions into a Float32Array for the PointCloud geometry.
 *
 * Simpler than the full GPU pipeline (plan §5.2) — fine for ML-A-60's ~10.7K points.
 * Only ML-A-60 is wired for MVP.
 */

import {
  PerspectiveCamera,
  WebGLRenderTarget,
  MeshDepthMaterial,
  RGBADepthPacking,
  Vector3,
  Matrix4,
  Scene,
  WebGLRenderer,
  NearestFilter,
  UnsignedByteType,
  RGBAFormat,
} from 'three'
import type { LidarSpec } from '../types'

const MAX_GRID_W = 192
const MAX_GRID_H = 56

export class DepthSampler {
  readonly spec: LidarSpec
  readonly gridW: number
  readonly gridH: number
  readonly pointCount: number

  private readonly camera: PerspectiveCamera
  private readonly rt: WebGLRenderTarget
  private readonly depthMaterial: MeshDepthMaterial
  private readonly rgbaBuf: Uint8Array
  private readonly positions: Float32Array
  private readonly invProj = new Matrix4()
  private readonly tmpVec = new Vector3()

  private accumulator = 0
  private readonly tickPeriod: number
  private lastUpdateCounter = 0
  private updateCounter = 0

  constructor(spec: LidarSpec) {
    this.spec = spec

    // Compute grid size = fovDegrees / angRes, capped.
    const rawW = Math.ceil(spec.fovH_deg / spec.angResH_deg)
    const rawH = Math.ceil(spec.fovV_deg / spec.angResV_deg)
    this.gridW = Math.min(rawW, MAX_GRID_W)
    this.gridH = Math.min(rawH, MAX_GRID_H)
    this.pointCount = this.gridW * this.gridH

    // Correct aspect so fovH and fovV both match the spec.
    // three.js PerspectiveCamera uses fovY + aspect → fovX = 2·atan(aspect·tan(fovY/2)).
    // We want tan(fovH/2)/tan(fovV/2) = aspect.
    const fovVRad = (spec.fovV_deg * Math.PI) / 180
    const fovHRad = (spec.fovH_deg * Math.PI) / 180
    const aspect = Math.tan(fovHRad / 2) / Math.tan(fovVRad / 2)

    this.camera = new PerspectiveCamera(
      spec.fovV_deg,
      aspect,
      0.1,
      spec.rangeMax_m,
    )

    this.rt = new WebGLRenderTarget(this.gridW, this.gridH, {
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      format: RGBAFormat,
      type: UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    })

    this.depthMaterial = new MeshDepthMaterial({
      depthPacking: RGBADepthPacking,
    })

    this.rgbaBuf = new Uint8Array(this.gridW * this.gridH * 4)
    this.positions = new Float32Array(this.pointCount * 3)

    this.tickPeriod = 1 / spec.fps
  }

  /** Call every frame with the player position + facing direction. */
  setPose(position: Vector3, direction: Vector3) {
    this.camera.position.copy(position)
    this.tmpVec.copy(position).add(direction)
    this.camera.lookAt(this.tmpVec)
    this.camera.updateMatrixWorld(true)
  }

  /**
   * Throttled sampling. Returns true iff positions were updated this tick.
   * Caller passes frame `delta` seconds from useFrame.
   */
  tick(scene: Scene, renderer: WebGLRenderer, delta: number): boolean {
    this.accumulator += delta
    if (this.accumulator < this.tickPeriod) return false
    this.accumulator -= this.tickPeriod
    if (this.accumulator > this.tickPeriod) this.accumulator = 0 // catch-up cap

    this.sampleOnce(scene, renderer)
    this.updateCounter++
    return true
  }

  /** Get the internal positions buffer. Valid after tick() returns true. */
  getPositions(): Float32Array {
    return this.positions
  }

  hasNewData(): boolean {
    if (this.updateCounter !== this.lastUpdateCounter) {
      this.lastUpdateCounter = this.updateCounter
      return true
    }
    return false
  }

  dispose() {
    this.rt.dispose()
    this.depthMaterial.dispose()
  }

  // ─── internals ──────────────────────────────────────────────────────────

  private sampleOnce(scene: Scene, renderer: WebGLRenderer) {
    // Preserve renderer state.
    const prevTarget = renderer.getRenderTarget()
    const prevOverride = scene.overrideMaterial

    scene.overrideMaterial = this.depthMaterial
    renderer.setRenderTarget(this.rt)
    renderer.clear(true, true, false)
    renderer.render(scene, this.camera)
    renderer.readRenderTargetPixels(
      this.rt,
      0,
      0,
      this.gridW,
      this.gridH,
      this.rgbaBuf,
    )

    // Restore.
    renderer.setRenderTarget(prevTarget)
    scene.overrideMaterial = prevOverride

    // Unproject every pixel from NDC (using the sampled non-linear depth from
    // RGBADepthPacking which encodes normalized [0..1] viewspace linearized
    // depth) back into world space.
    // NOTE: MeshDepthMaterial with RGBADepthPacking writes linear
    // (camera-space) depth in [0..1] = (z - near) / (far - near).
    // So we reconstruct: viewZ = -(near + d * (far - near))  (camera looks -Z)
    const near = this.camera.near
    const far = this.camera.far
    this.invProj.copy(this.camera.projectionMatrix).invert()
    const v = this.tmpVec

    for (let y = 0; y < this.gridH; y++) {
      for (let x = 0; x < this.gridW; x++) {
        const i = (y * this.gridW + x) * 4
        // Unpack RGBADepthPacking: d = dot(rgba, shiftVec).
        const r = this.rgbaBuf[i]! / 255
        const g = this.rgbaBuf[i + 1]! / 255
        const b = this.rgbaBuf[i + 2]! / 255
        const a = this.rgbaBuf[i + 3]! / 255
        const d =
          r * (1 / (256 * 256 * 256)) +
          g * (1 / (256 * 256)) +
          b * (1 / 256) +
          a

        const pIdx = (y * this.gridW + x) * 3

        // d === 1.0 means background (no geometry). Encode as NaN so vertex
        // shader can discard; simplest for MVP is to place very far away.
        if (d >= 0.9999) {
          this.positions[pIdx] = 0
          this.positions[pIdx + 1] = -10000 // below ground = hidden
          this.positions[pIdx + 2] = 0
          continue
        }

        const viewZ = -(near + d * (far - near))

        // NDC xy at this pixel center.
        const ndcX = ((x + 0.5) / this.gridW) * 2 - 1
        const ndcY = ((y + 0.5) / this.gridH) * 2 - 1

        // Reconstruct view-space position from NDC + linear viewZ.
        // PerspectiveCamera projection: xNdc = (P00·xView + P02·zView) / -zView
        //   so xView = (xNdc·(-zView) - P02·zView) / P00 = -zView·(xNdc - P02)/P00
        // Using invProj on (xNdc, yNdc, 0, 1) gives ray; scale so z matches viewZ.
        const rayX = ndcX
        const rayY = ndcY
        // Direction in view space through pixel at z = -1:
        // invProj * (xNdc, yNdc, -1, 1) produces a point on the near plane
        // (approximately). Simpler: use inverse projection on a point at NDC z = 1
        // (far plane) and scale by |viewZ/far|.
        v.set(rayX, rayY, 1).applyMatrix4(this.invProj)
        // v is now in view space on the far plane. Scale linearly so that
        // v.z equals viewZ.
        const scale = viewZ / v.z
        v.multiplyScalar(scale)

        // view → world
        v.applyMatrix4(this.camera.matrixWorld)

        this.positions[pIdx] = v.x
        this.positions[pIdx + 1] = v.y
        this.positions[pIdx + 2] = v.z
      }
    }
  }
}
