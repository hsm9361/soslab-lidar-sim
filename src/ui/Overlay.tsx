/**
 * Minimal HUD overlay:
 *   - top-left brand-ish shadow layer (no longer shows lidar spec — SpecPanel owns that)
 *   - bottom-center controls hint
 *   - bottom-left: live perf readout polled from window.__perfProbe (1 Hz)
 *   - center: crosshair dot
 *
 * No props — all lidar info now lives in SpecPanel; scene/lidar selectors are
 * rendered by App directly.
 */

import { useEffect, useState } from 'react'

const panel: React.CSSProperties = {
  position: 'absolute',
  pointerEvents: 'none',
  color: 'rgba(255,255,255,0.92)',
  textShadow: '0 1px 2px rgba(0,0,0,0.7)',
  fontSize: 13,
  letterSpacing: 0.2,
}

function PerfReadout() {
  const [snap, setSnap] = useState(() => window.__perfProbe)

  useEffect(() => {
    // Poll the probe snapshot at 1 Hz — the probe itself re-publishes at 2 Hz,
    // so we under-sample intentionally to keep the overlay readable.
    const id = window.setInterval(() => {
      setSnap(window.__perfProbe)
    }, 1000)
    return () => window.clearInterval(id)
  }, [])

  if (!snap) return null

  return (
    <div
      style={{
        ...panel,
        bottom: 16,
        left: 20,
        fontSize: 11,
        opacity: 0.7,
        fontVariantNumeric: 'tabular-nums',
        fontFamily: "'Noto Sans KR', system-ui, sans-serif",
      }}
    >
      {snap.avgFps.toFixed(0)} fps avg · {snap.minFps.toFixed(0)} min ·{' '}
      p95 {snap.p95FrameTimeMs.toFixed(1)}ms
    </div>
  )
}

export default function Overlay() {
  return (
    <>
      {/* Brand */}
      <div
        style={{
          ...panel,
          top: 16,
          left: '50%',
          transform: 'translateX(-50%)',
          fontFamily: "'Noto Sans KR', system-ui, sans-serif",
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: 1 }}>
          SOSLAB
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

      {/* Perf readout */}
      <PerfReadout />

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
