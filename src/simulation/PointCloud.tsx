/**
 * PointCloud renderer — a <points> primitive backed by a Float32Array.
 *
 * Parent calls `updatePositions(src, count)` each lidar tick; we copy into
 * the BufferAttribute and mark it needsUpdate.
 */

import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, Points } from 'three'
import { MAX_POINTS_CAP, POINT_BASE_SIZE, POINT_REF_COUNT } from '../constants'

export const MAX_POINTS = MAX_POINTS_CAP

export interface PointCloudHandle {
  updatePositions(src: Float32Array, count: number): void
}

export interface PointCloudProps {
  /** Hex color for points. Defaults to SOSLAB accent green. */
  color?: string
  /**
   * Reference point count for density-adaptive sizing. When the active sampler
   * produces `activeCount` points, the rendered size becomes
   * `POINT_BASE_SIZE * sqrt(POINT_REF_COUNT / activeCount)` — high-resolution
   * lidars (SL-U-Fine) render as fine mist, low-resolution (ML-A-60) as
   * coarser blobs. Pass `activeCount` from the selected LidarSpec's sampler.
   */
  activeCount?: number
  /** Override the computed size entirely. Mainly for dev tuning. */
  sizeOverride?: number
}

const PointCloud = forwardRef<PointCloudHandle, PointCloudProps>(
  function PointCloud({ color = '#00ff88', activeCount, sizeOverride }, ref) {
    const pointsRef = useRef<Points>(null)

    const { geometry, positionAttr } = useMemo(() => {
      const positions = new Float32Array(MAX_POINTS * 3)
      // Initialize off-screen so no phantom point at origin flashes.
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
        dst.set(src.subarray(0, n * 3))
        positionAttr.needsUpdate = true
        geometry.setDrawRange(0, n)
      },
    }))

    const size =
      sizeOverride ??
      (activeCount && activeCount > 0
        ? POINT_BASE_SIZE * Math.sqrt(POINT_REF_COUNT / activeCount)
        : POINT_BASE_SIZE)

    return (
      <points ref={pointsRef} geometry={geometry} frustumCulled={false}>
        <pointsMaterial
          size={size}
          color={color}
          sizeAttenuation
          depthTest
          transparent={false}
        />
      </points>
    )
  },
)

export default PointCloud
