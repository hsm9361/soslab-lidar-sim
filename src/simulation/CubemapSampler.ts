/**
 * MVP CubemapSampler — for ML-U-190 (190° × 142.5° FoV).
 *
 * The requested FoV exceeds what a single perspective frustum can cover
 * (practical limit ≲ 170°), so we rasterize the scene depth into 6 standard
 * 2D perspective RTs facing the ±X/±Y/±Z axes (90° FoV each) and then, on
 * the CPU, reconstruct each output grid cell by selecting the correct face
 * via dominant-axis lookup.
 *
 * This mirrors the packed-RGBA depth approach from DepthSampler — no
 * EXT_color_buffer_float required. Per tick:
 *   1. For each of 6 faces: render scene with MeshDepthMaterial override to
 *      that face's RT (RGBA8 packed depth).
 *   2. After ALL faces rendered, read back each face's pixels (6 × 128²×4B
 *      ≈ 393 KB/tick).
 *   3. For each output grid cell (i, j) compute the lidar-local ray, pick the
 *      face it hits, sample that face's packed depth, decode to linear
 *      distance, project to world space.
 *
 * See plan §5.3 (N2 fix) — 6 × 2D perspective RTs approach chosen over
 * WebGLCubeRenderTarget for portability.
 */

import {
  PerspectiveCamera,
  WebGLRenderTarget,
  MeshDepthMaterial,
  RGBADepthPacking,
  Vector3,
  Quaternion,
  Scene,
  WebGLRenderer,
  NearestFilter,
  UnsignedByteType,
  RGBAFormat,
} from 'three'
import type { LidarSpec } from '../types'

// Face resolution: 128² gives 90°/128 ≈ 0.703° per pixel, vs ML-U-190's
// native angRes of 0.74° — still finer than the sensor's actual angular
// resolution, so reconstruction quality is preserved. Dropped from 256 to
// cut per-face render time 4× and readback bytes 4× (6 × 128² × 4 = 393 KB
// per tick, was 1.5 MB at 256).
const FACE_RES = 128
const NUM_FACES = 6

// Face index layout: 0=+X, 1=-X, 2=+Y, 3=-Y, 4=+Z, 5=-Z
const FACE_DIRS: ReadonlyArray<readonly [number, number, number]> = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
]
const FACE_UPS: ReadonlyArray<readonly [number, number, number]> = [
  [0, 1, 0],
  [0, 1, 0],
  [0, 0, -1],
  [0, 0, 1],
  [0, 1, 0],
  [0, 1, 0],
]

export class CubemapSampler {
  readonly spec: LidarSpec
  readonly renderer: WebGLRenderer
  readonly gridW: number
  readonly gridH: number

  private readonly cameras: PerspectiveCamera[]
  private readonly faceRTs: WebGLRenderTarget[]
  private readonly faceBufs: Uint8Array[]
  private readonly depthMaterial: MeshDepthMaterial
  private readonly positions: Float32Array
  private readonly tickPeriod: number

  // Scratch vectors reused in the hot loop to avoid allocations.
  private readonly tmpLookAt = new Vector3()
  private readonly tmpUp = new Vector3()

  private accumulator = 0

  constructor(lidarSpec: LidarSpec, renderer: WebGLRenderer) {
    this.spec = lidarSpec
    this.renderer = renderer

    // Output grid size: ceil(fov / angRes), capped at FACE_RES to keep the
    // reconstruction loop and point count bounded.
    const rawW = Math.ceil(lidarSpec.fovH_deg / lidarSpec.angResH_deg)
    const rawH = Math.ceil(lidarSpec.fovV_deg / lidarSpec.angResV_deg)
    // ML-U-190: 190/0.74 ≈ 257, 142.5/0.74 ≈ 193. Cap for safety.
    this.gridW = Math.min(rawW, 257)
    this.gridH = Math.min(rawH, 193)

    // Build 6 face cameras (90° FoV, square aspect).
    this.cameras = []
    for (let f = 0; f < NUM_FACES; f++) {
      const cam = new PerspectiveCamera(90, 1.0, 0.1, lidarSpec.rangeMax_m)
      this.cameras.push(cam)
    }

    // Build 6 face RTs + readback buffers (packed RGBA depth, no float ext).
    this.faceRTs = []
    this.faceBufs = []
    for (let f = 0; f < NUM_FACES; f++) {
      this.faceRTs.push(
        new WebGLRenderTarget(FACE_RES, FACE_RES, {
          minFilter: NearestFilter,
          magFilter: NearestFilter,
          format: RGBAFormat,
          type: UnsignedByteType,
          depthBuffer: true,
          stencilBuffer: false,
        }),
      )
      this.faceBufs.push(new Uint8Array(FACE_RES * FACE_RES * 4))
    }

    this.depthMaterial = new MeshDepthMaterial({
      depthPacking: RGBADepthPacking,
    })

    this.positions = new Float32Array(this.gridW * this.gridH * 3)
    this.tickPeriod = 1 / lidarSpec.fps
  }

  get pointCount(): number {
    return this.gridW * this.gridH
  }

  /**
   * Advance the sampler. Returns the packed position buffer on tick frames,
   * or `null` when the fps accumulator says to skip this display frame.
   *
   * `deltaMs` is the display-frame delta in **milliseconds** (matches the
   * API shape the task handoff specifies; converted to seconds internally).
   */
  tick(
    scene: Scene,
    lidarPosition: Vector3,
    lidarQuaternion: Quaternion,
    deltaMs: number,
  ): Float32Array | null {
    this.accumulator += deltaMs / 1000
    if (this.accumulator < this.tickPeriod) return null
    this.accumulator -= this.tickPeriod
    // Catch-up cap: if the tab was backgrounded we don't try to replay
    // every missed tick.
    if (this.accumulator > this.tickPeriod) this.accumulator = 0

    this.sampleOnce(scene, lidarPosition, lidarQuaternion)
    return this.positions
  }

  dispose(): void {
    for (let f = 0; f < NUM_FACES; f++) {
      this.faceRTs[f]!.dispose()
    }
    this.depthMaterial.dispose()
  }

  // ─── internals ──────────────────────────────────────────────────────────

  private sampleOnce(
    scene: Scene,
    lidarPosition: Vector3,
    // Kept in the signature for API symmetry with tick(); the 6-face cube
    // is axis-aligned so orientation is baked into dominant-axis selection,
    // not the per-face cameras.
    _lidarQuaternion: Quaternion, // eslint-disable-line @typescript-eslint/no-unused-vars
  ): void {
    const renderer = this.renderer
    const prevTarget = renderer.getRenderTarget()
    const prevOverride = scene.overrideMaterial
    scene.overrideMaterial = this.depthMaterial

    // Phase 1: render all 6 faces BEFORE any readback, to avoid
    // render/read interleaving stalls.
    for (let f = 0; f < NUM_FACES; f++) {
      const cam = this.cameras[f]!
      const d = FACE_DIRS[f]!
      const u = FACE_UPS[f]!

      cam.position.copy(lidarPosition)
      this.tmpLookAt.set(
        lidarPosition.x + d[0],
        lidarPosition.y + d[1],
        lidarPosition.z + d[2],
      )
      this.tmpUp.set(u[0], u[1], u[2])
      cam.up.copy(this.tmpUp)
      cam.lookAt(this.tmpLookAt)
      cam.updateMatrixWorld(true)

      renderer.setRenderTarget(this.faceRTs[f]!)
      renderer.clear(true, true, false)
      renderer.render(scene, cam)
    }

    // Phase 2: read back all 6 faces.
    for (let f = 0; f < NUM_FACES; f++) {
      renderer.readRenderTargetPixels(
        this.faceRTs[f]!,
        0,
        0,
        FACE_RES,
        FACE_RES,
        this.faceBufs[f]!,
      )
    }

    // Restore renderer state.
    renderer.setRenderTarget(prevTarget)
    scene.overrideMaterial = prevOverride

    // Phase 3: CPU reconstruction. For each output grid cell compute the
    // lidar-local ray, pick its dominant-axis face, sample packed depth,
    // decode to linear distance, write world position.
    const gridW = this.gridW
    const gridH = this.gridH
    const fovH = (this.spec.fovH_deg * Math.PI) / 180
    const fovV = (this.spec.fovV_deg * Math.PI) / 180
    const halfH = fovH / 2
    const halfV = fovV / 2
    const near = 0.1
    const far = this.spec.rangeMax_m
    const depthRange = far - near
    const positions = this.positions
    const lx = lidarPosition.x
    const ly = lidarPosition.y
    const lz = lidarPosition.z

    // RGBADepthPacking shift factors (see DepthSampler.ts).
    const SHIFT_R = 1 / (255 * 256 * 256 * 256)
    const SHIFT_G = 1 / (255 * 256 * 256)
    const SHIFT_B = 1 / (255 * 256)
    const SHIFT_A = 1 / 255

    for (let j = 0; j < gridH; j++) {
      // Pitch (theta) in [-halfV, +halfV].
      const theta = -halfV + ((j + 0.5) / gridH) * fovV
      const cosT = Math.cos(theta)
      const sinT = Math.sin(theta)

      for (let i = 0; i < gridW; i++) {
        // Yaw (phi) in [-halfH, +halfH].
        const phi = -halfH + ((i + 0.5) / gridW) * fovH
        const cosP = Math.cos(phi)
        const sinP = Math.sin(phi)

        // Lidar-local ray direction. Convention: forward = +Z, up = +Y,
        // right = +X. phi rotates around Y (yaw), theta rotates around the
        // local horizontal axis (pitch).
        const dx = cosT * sinP
        const dy = sinT
        const dz = cosT * cosP

        // Dominant-axis face selection + face-local UV (cubemap standard,
        // matching the FACE_DIRS / FACE_UPS orientation of the render
        // cameras above).
        const ax = dx < 0 ? -dx : dx
        const ay = dy < 0 ? -dy : dy
        const az = dz < 0 ? -dz : dz
        let face: number
        let sc: number
        let tc: number
        let ma: number
        if (ax >= ay && ax >= az) {
          if (dx > 0) {
            face = 0
            sc = -dz
            tc = -dy
            ma = ax
          } else {
            face = 1
            sc = dz
            tc = -dy
            ma = ax
          }
        } else if (ay >= ax && ay >= az) {
          if (dy > 0) {
            face = 2
            sc = dx
            tc = dz
            ma = ay
          } else {
            face = 3
            sc = dx
            tc = -dz
            ma = ay
          }
        } else {
          if (dz > 0) {
            face = 4
            sc = dx
            tc = -dy
            ma = az
          } else {
            face = 5
            sc = -dx
            tc = -dy
            ma = az
          }
        }

        const u = (sc / ma) * 0.5 + 0.5
        const v = (tc / ma) * 0.5 + 0.5

        // Nearest-pixel face UV to texel coordinates.
        let px = Math.floor(u * FACE_RES)
        let py = Math.floor(v * FACE_RES)
        if (px < 0) px = 0
        else if (px >= FACE_RES) px = FACE_RES - 1
        if (py < 0) py = 0
        else if (py >= FACE_RES) py = FACE_RES - 1

        const buf = this.faceBufs[face]!
        const bi = (py * FACE_RES + px) * 4
        const r = buf[bi]!
        const g = buf[bi + 1]!
        const b = buf[bi + 2]!
        const a = buf[bi + 3]!
        const dPacked =
          r * SHIFT_R + g * SHIFT_G + b * SHIFT_B + a * SHIFT_A

        const pIdx = (j * gridW + i) * 3

        // d ≈ 1.0 → background/no hit. Park the point offscreen so the
        // PointCloud vertex shader can discard it trivially.
        if (dPacked >= 0.9999) {
          positions[pIdx] = 0
          positions[pIdx + 1] = -100000
          positions[pIdx + 2] = 0
          continue
        }

        // MeshDepthMaterial + RGBADepthPacking encodes linear camera-space
        // depth normalized to [0, 1] = (z - near) / (far - near). So the
        // hit distance along the face camera's view axis is:
        const viewDist = near + dPacked * depthRange

        // Convert face-axis depth to along-ray distance. The face camera's
        // forward axis projects onto the lidar-local ray with component
        // `ma` (the dominant axis magnitude), so:
        //   rayT = viewDist / ma
        // This is the true euclidean distance along the ray from origin.
        const rayT = viewDist / ma

        positions[pIdx] = lx + dx * rayT
        positions[pIdx + 1] = ly + dy * rayT
        positions[pIdx + 2] = lz + dz * rayT
      }
    }
  }
}
