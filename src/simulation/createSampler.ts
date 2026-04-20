/**
 * Sampler factory — hides the per-class API differences behind a uniform shape
 * so `useLidarSimulation` can dispatch without conditional API calls.
 *
 * Dispatch rules (plan §5.1):
 *   - `spec.kind === '2d'`                 → RingSampler
 *   - `spec.kind === '3d'` AND fovH > 120  → CubemapSampler
 *   - otherwise                            → DepthSampler
 *
 * Each class has a different tick signature; we adapt them here:
 *   - DepthSampler.tick(scene, renderer, deltaSeconds)
 *                   + setPose(position, direction) + hasNewData() + getPositions()
 *   - CubemapSampler.tick(scene, position, quaternion, deltaMs)  → Float32Array | null
 *   - RingSampler.tick(scene, position, quaternion, deltaMs)     → Float32Array | null
 */

import type { Scene, WebGLRenderer, Vector3, Quaternion } from 'three'
import type { LidarSpec, PointSamplerKind } from '../types'
import { DepthSampler } from './DepthSampler'
import { CubemapSampler } from './CubemapSampler'
import { RingSampler } from './RingSampler'

/** Pose snapshot captured from the main R3F camera once per frame. */
export interface SamplerPose {
  position: Vector3
  direction: Vector3
  quaternion: Quaternion
}

/** Uniform sampler shape returned by {@link createSampler}. */
export interface SamplerInstance {
  kind: PointSamplerKind
  pointCount: number
  /** Ring sampler only — rebuilds BVH when the THREE.Scene root changes. */
  setScene?: (scene: Scene) => void
  /**
   * Advance the sampler one frame.
   * @param deltaSeconds frame delta in seconds (useFrame's `delta`)
   * @returns Float32Array of `pointCount * 3` world positions when new data
   *          was produced this frame, or `null` to skip the PointCloud update.
   */
  update: (
    scene: Scene,
    renderer: WebGLRenderer,
    pose: SamplerPose,
    deltaSeconds: number,
  ) => Float32Array | null
  dispose: () => void
}

export function pickSamplerKind(spec: LidarSpec): PointSamplerKind {
  if (spec.kind === '2d') return 'ring'
  // Perspective-frustum safe limit is ~170°, but we pick 120° per plan §5.1
  // so models like ML-U-140/190 and any future wide 3D skew to cubemap.
  if (spec.fovH_deg > 120) return 'cubemap'
  return 'depth'
}

export function createSampler(
  spec: LidarSpec,
  renderer: WebGLRenderer,
): SamplerInstance {
  const kind = pickSamplerKind(spec)

  if (kind === 'depth') {
    const sampler = new DepthSampler(spec)
    return {
      kind,
      get pointCount() {
        return sampler.pointCount
      },
      update(scene, gl, pose, deltaSeconds) {
        sampler.setPose(pose.position, pose.direction)
        sampler.tick(scene, gl, deltaSeconds)
        if (sampler.hasNewData()) return sampler.getPositions()
        return null
      },
      dispose() {
        sampler.dispose()
      },
    }
  }

  if (kind === 'cubemap') {
    const sampler = new CubemapSampler(spec, renderer)
    return {
      kind,
      get pointCount() {
        return sampler.pointCount
      },
      update(scene, _gl, pose, deltaSeconds) {
        return sampler.tick(
          scene,
          pose.position,
          pose.quaternion,
          deltaSeconds * 1000,
        )
      },
      dispose() {
        sampler.dispose()
      },
    }
  }

  // ring
  const sampler = new RingSampler(spec)
  return {
    kind,
    get pointCount() {
      return sampler.pointCount
    },
    setScene(scene) {
      sampler.setScene(scene)
    },
    update(scene, _gl, pose, deltaSeconds) {
      return sampler.tick(
        scene,
        pose.position,
        pose.quaternion,
        deltaSeconds * 1000,
      )
    },
    dispose() {
      sampler.dispose()
    },
  }
}
