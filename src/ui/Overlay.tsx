/**
 * Minimal HUD overlay:
 *   - top-left: brand + active lidar spec
 *   - bottom-center: controls hint
 *   - center: crosshair dot
 */

import type { LidarSpec } from '../types'

interface Props {
  spec: LidarSpec
}

const panel: React.CSSProperties = {
  position: 'absolute',
  pointerEvents: 'none',
  color: 'rgba(255,255,255,0.92)',
  textShadow: '0 1px 2px rgba(0,0,0,0.7)',
  fontSize: 13,
  letterSpacing: 0.2,
}

export default function Overlay({ spec }: Props) {
  return (
    <>
      {/* Brand + spec */}
      <div
        style={{
          ...panel,
          top: 16,
          left: 20,
          fontFamily: "'Noto Sans KR', system-ui, sans-serif",
        }}
      >
        <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: 1 }}>
          SOSLAB
        </div>
        <div style={{ marginTop: 4, fontSize: 12, opacity: 0.85 }}>
          LiDAR: <span style={{ color: '#00ff88' }}>{spec.displayName}</span>
        </div>
        <div style={{ marginTop: 2, fontSize: 11, opacity: 0.75 }}>
          FoV {spec.fovH_deg}° × {spec.fovV_deg}° · Range {spec.rangeMax_m}m ·{' '}
          {spec.angResH_deg}° · {spec.fps}fps
        </div>
      </div>

      {/* Controls hint */}
      <div
        style={{
          ...panel,
          bottom: 20,
          left: '50%',
          transform: 'translateX(-50%)',
          fontSize: 12,
          opacity: 0.8,
        }}
      >
        WASD to move · Mouse to look · Click canvas to lock pointer
      </div>

      {/* Crosshair */}
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          width: 4,
          height: 4,
          marginLeft: -2,
          marginTop: -2,
          borderRadius: '50%',
          backgroundColor: 'rgba(255,255,255,0.7)',
          pointerEvents: 'none',
        }}
      />
    </>
  )
}
