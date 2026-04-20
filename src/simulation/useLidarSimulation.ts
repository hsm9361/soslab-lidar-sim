/**
 * useLidarSimulation — R3F hook that drives the DepthSampler each frame.
 *
 * Reads player position/direction from the main camera, advances the sampler,
 * and pipes new positions into the given PointCloud ref.
 */

import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'
import { DepthSampler } from './DepthSampler'
import type { PointCloudHandle } from './PointCloud'
import type { LidarSpec } from '../types'

export function useLidarSimulation(
  spec: LidarSpec,
  pcRef: React.RefObject<PointCloudHandle>,
) {
  const { scene, gl, camera } = useThree()
  const sampler = useMemo(() => new DepthSampler(spec), [spec])

  // Dispose on unmount / spec change.
  useEffect(() => {
    return () => sampler.dispose()
  }, [sampler])

  const pos = useRef(new Vector3())
  const dir = useRef(new Vector3())

  useFrame((_, delta) => {
    camera.getWorldPosition(pos.current)
    camera.getWorldDirection(dir.current)
    sampler.setPose(pos.current, dir.current)

    sampler.tick(scene, gl, delta)

    if (sampler.hasNewData() && pcRef.current) {
      pcRef.current.updatePositions(sampler.getPositions(), sampler.pointCount)
    }
  })

  return sampler
}
