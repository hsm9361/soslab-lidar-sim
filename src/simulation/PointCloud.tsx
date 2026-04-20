/**
 * PointCloud renderer — a <points> primitive backed by a Float32Array.
 *
 * Parent calls `updatePositions(src, count)` each lidar tick; we copy into
 * the BufferAttribute and mark it needsUpdate.
 */

import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, Points } from 'three'

export const MAX_POINTS = 20_000

export interface PointCloudHandle {
  updatePositions(src: Float32Array, count: number): void
}

const PointCloud = forwardRef<PointCloudHandle>(function PointCloud(_, ref) {
  const pointsRef = useRef<Points>(null)

  const { geometry, positionAttr } = useMemo(() => {
    const positions = new Float32Array(MAX_POINTS * 3)
    // Initialize to off-screen so no phantom point at origin flashes.
    for (let i = 0; i < MAX_POINTS; i++) {
      positions[i * 3] = 0
      positions[i * 3 + 1] = -10000
      positions[i * 3 + 2] = 0
    }
    const positionAttr = new BufferAttribute(positions, 3)
    positionAttr.setUsage(35048 /* DynamicDrawUsage */)
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', positionAttr)
    geometry.setDrawRange(0, 0)
    return { geometry, positionAttr }
  }, [])

  useImperativeHandle(ref, () => ({
    updatePositions(src: Float32Array, count: number) {
      const n = Math.min(count, MAX_POINTS)
      const dst = positionAttr.array as Float32Array
      // Copy only the populated prefix.
      dst.set(src.subarray(0, n * 3))
      positionAttr.needsUpdate = true
      geometry.setDrawRange(0, n)
    },
  }))

  return (
    <points ref={pointsRef} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        size={0.08}
        color="#00ff88"
        sizeAttenuation
        depthTest
        transparent={false}
      />
    </points>
  )
})

export default PointCloud
