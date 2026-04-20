/**
 * PointCloud renderer — single <points> primitive backed by a Float32Array.
 *
 * Parent calls `updatePositions(src, count)` each lidar tick; we copy into
 * the BufferAttribute and mark it needsUpdate.
 *
 * Material uses a circular radial-gradient sprite and AdditiveBlending, so
 * overlapping samples smoothly brighten instead of forming harsh squared
 * splotches.
 */

import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Points,
} from 'three'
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

/**
 * Build a soft circular sprite once at module load and reuse it across all
 * points materials — a radial gradient from opaque center to transparent
 * edge produces a round laser "dot" instead of the default square sprite.
 */
function makeCircleSprite(size = 64): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2,
  )
  g.addColorStop(0.0, 'rgba(255,255,255,1)')
  g.addColorStop(0.4, 'rgba(255,255,255,0.6)')
  g.addColorStop(1.0, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new CanvasTexture(c)
  tex.needsUpdate = true
  return tex
}

const CIRCLE_SPRITE = makeCircleSprite(64)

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
      const attr = new BufferAttribute(positions, 3)
      attr.setUsage(35048 /* DynamicDrawUsage */)
      const geom = new BufferGeometry()
      geom.setAttribute('position', attr)
      geom.setDrawRange(0, 0)
      return { geometry: geom, positionAttr: attr }
    }, [])

    useImperativeHandle(ref, () => ({
      updatePositions(src: Float32Array, count: number) {
        const n = Math.min(count, MAX_POINTS)
        const live = positionAttr.array as Float32Array
        live.set(src.subarray(0, n * 3))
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
          map={CIRCLE_SPRITE}
          alphaTest={0.02}
          size={size}
          color={color}
          sizeAttenuation
          transparent
          opacity={0.55}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </points>
    )
  },
)

export default PointCloud
