/**
 * RingSampler — CPU raycaster with BVH acceleration for 2D single-plane lidars.
 *
 * GL-5 spec: 270° horizontal FOV, 0.18° resolution → 1500 rays per frame,
 * all in the horizontal plane at lidar height. 40 Hz = 60K raycasts/sec.
 *
 * BVH (three-mesh-bvh) is required — without it 60K ray/sec would stall the
 * main thread on any complex scene. BVH construction happens once in setScene()
 * and is torn down in dispose().
 *
 * Plan §5.4.
 */

import * as THREE from 'three'
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh'
import type { LidarSpec } from '../types'

// Monkey-patch THREE.Mesh once at module load — safe because acceleratedRaycast
// is fully backward-compatible with the stock raycast implementation.
type BvhGeometry = THREE.BufferGeometry & {
  boundsTree?: unknown
  computeBoundsTree: typeof computeBoundsTree
  disposeBoundsTree: typeof disposeBoundsTree
}
;(THREE.BufferGeometry.prototype as BvhGeometry).computeBoundsTree = computeBoundsTree
;(THREE.BufferGeometry.prototype as BvhGeometry).disposeBoundsTree = disposeBoundsTree
THREE.Mesh.prototype.raycast = acceleratedRaycast

export class RingSampler {
  readonly spec: LidarSpec

  private readonly _pointCount: number
  private readonly positions: Float32Array
  private readonly raycaster: THREE.Raycaster
  private readonly rayDir = new THREE.Vector3()

  private bvhMeshes: THREE.Mesh[] = []

  private accumulator = 0
  private readonly tickPeriod: number // ms

  constructor(lidarSpec: LidarSpec) {
    this.spec = lidarSpec

    // 270° / 0.18° = 1500 exactly for GL-5
    this._pointCount = Math.round(lidarSpec.fovH_deg / lidarSpec.angResH_deg)
    this.positions = new Float32Array(this._pointCount * 3)

    this.raycaster = new THREE.Raycaster()
    this.raycaster.far = lidarSpec.rangeMax_m

    // tickPeriod in milliseconds
    this.tickPeriod = 1000 / lidarSpec.fps
  }

  /** Returns the number of rays (points) per scan — 1500 for GL-5. */
  get pointCount(): number {
    return this._pointCount
  }

  /**
   * Call when the THREE.Scene changes. Traverses every Mesh and builds a BVH
   * on its geometry so raycasts are O(log n) rather than O(n).
   */
  setScene(scene: THREE.Scene): void {
    // Dispose previous BVH data
    this._disposeBvh()

    this.bvhMeshes = []

    scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return
      const geo = obj.geometry as BvhGeometry | undefined
      if (!geo) return
      if (!geo.boundsTree) {
        geo.computeBoundsTree()
      }
      this.bvhMeshes.push(obj)
    })
  }

  /**
   * Throttled sampling at lidar fps.
   * Returns a Float32Array of pointCount*3 world-space positions, or null when
   * the accumulator has not yet reached the tick interval.
   *
   * deltaMs — frame delta in milliseconds (from useFrame's `delta * 1000` or
   * equivalent).
   */
  tick(
    scene: THREE.Scene,
    lidarPosition: THREE.Vector3,
    lidarQuaternion: THREE.Quaternion,
    deltaMs: number,
  ): Float32Array | null {
    this.accumulator += deltaMs
    if (this.accumulator < this.tickPeriod) return null
    this.accumulator -= this.tickPeriod
    // Cap catch-up to avoid burst raycasting after a stall
    if (this.accumulator > this.tickPeriod) this.accumulator = 0

    this._sample(scene, lidarPosition, lidarQuaternion)
    return this.positions
  }

  /** Release BVH memory for all tracked meshes. */
  dispose(): void {
    this._disposeBvh()
  }

  // ─── internals ──────────────────────────────────────────────────────────────

  private _sample(
    scene: THREE.Scene,
    lidarPosition: THREE.Vector3,
    lidarQuaternion: THREE.Quaternion,
  ): void {
    const n = this._pointCount
    const halfFov = (this.spec.fovH_deg * Math.PI) / 180 / 2 // radians

    for (let i = 0; i < n; i++) {
      // Angle centred at forward (0°), spanning ±halfFov
      const angle = (i / n) * this.spec.fovH_deg * (Math.PI / 180) - halfFov

      // Ray direction in lidar-local space: horizontal plane, -Z is forward
      this.rayDir.set(Math.sin(angle), 0, -Math.cos(angle))

      // Rotate into world space using the lidar's quaternion
      this.rayDir.applyQuaternion(lidarQuaternion)

      this.raycaster.set(lidarPosition, this.rayDir)

      const hits = this.raycaster.intersectObjects(scene.children, true)

      const pIdx = i * 3
      if (hits.length > 0) {
        const pt = hits[0]!.point
        this.positions[pIdx] = pt.x
        this.positions[pIdx + 1] = pt.y
        this.positions[pIdx + 2] = pt.z
      } else {
        // No hit — encode as offscreen sentinel (below ground)
        this.positions[pIdx] = 0
        this.positions[pIdx + 1] = -100000
        this.positions[pIdx + 2] = 0
      }
    }
  }

  private _disposeBvh(): void {
    for (const mesh of this.bvhMeshes) {
      const geo = mesh.geometry as BvhGeometry
      if (geo.boundsTree) {
        geo.disposeBoundsTree()
      }
    }
    this.bvhMeshes = []
  }
}
