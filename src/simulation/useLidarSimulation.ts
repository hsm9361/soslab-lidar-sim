/**
 * useLidarSimulation — R3F hook that dispatches to the correct sampler
 * (Depth / Cubemap / Ring) based on LidarSpec and drives it each frame.
 *
 * Responsibilities:
 *   - Build the right sampler for `spec` via `createSampler()`.
 *   - Dispose the previous sampler and clear the PointCloud when `spec` changes.
 *   - For the ring sampler, rebuild BVH when the THREE.Scene root changes.
 *   - Read player pose (position / direction / quaternion) from the main
 *     R3F camera each frame and pipe new sample positions into the PointCloud.
 *
 * Returns the live `pointCount` so the parent (App.tsx) can pass it to
 * PointCloud for density-adaptive sizing.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Quaternion, Vector3 } from 'three'
import { createSampler, type SamplerInstance, type SamplerPose } from './createSampler'
import type { PointCloudHandle } from './PointCloud'
import type { LidarSpec } from '../types'

export interface UseLidarSimulationResult {
  /** Number of points the active sampler produces per tick. */
  pointCount: number
  /** Which sampler flavor is active (`'depth'` / `'cubemap'` / `'ring'`). */
  kind: SamplerInstance['kind']
}

export function useLidarSimulation(
  spec: LidarSpec,
  pcRef: React.RefObject<PointCloudHandle | null>,
): UseLidarSimulationResult {
  const { scene, gl, camera } = useThree()

  // Build a new sampler on spec change. gl/scene identities are stable across
  // a Canvas lifetime, so depending on `spec` alone is correct — ring BVH
  // rebuild on scene change is handled separately below.
  const sampler = useMemo(
    () => createSampler(spec, gl),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spec],
  )

  // Expose the active point count to the consumer.
  const [result, setResult] = useState<UseLidarSimulationResult>(() => ({
    pointCount: sampler.pointCount,
    kind: sampler.kind,
  }))

  // Wire ring BVH to scene identity; dispose on spec change / unmount. When
  // spec changes, also clear the old points from the PointCloud so they
  // don't linger during the transition to the new sampler.
  useEffect(() => {
    if (sampler.setScene) sampler.setScene(scene)

    setResult({ pointCount: sampler.pointCount, kind: sampler.kind })

    // Clear PointCloud immediately so stale points from the previous
    // spec/sampler don't linger on screen.
    if (pcRef.current) {
      pcRef.current.updatePositions(EMPTY_POSITIONS, 0)
    }

    return () => {
      sampler.dispose()
    }
  }, [sampler, scene, pcRef])

  // Pose scratch vectors — reused every frame to avoid per-frame allocation.
  const pose = useRef<SamplerPose>({
    position: new Vector3(),
    direction: new Vector3(),
    quaternion: new Quaternion(),
  })

  useFrame((_, delta) => {
    const p = pose.current
    camera.getWorldPosition(p.position)
    camera.getWorldDirection(p.direction)
    camera.getWorldQuaternion(p.quaternion)

    const positions = sampler.update(scene, gl, p, delta)
    if (positions && pcRef.current) {
      pcRef.current.updatePositions(positions, sampler.pointCount)
    }
  })

  return result
}

// Shared empty buffer for the "clear the point cloud" path — avoids allocating
// a fresh Float32Array each time the lidar or scene switches.
const EMPTY_POSITIONS = new Float32Array(0)
