/**
 * Minimal HUD overlay:
 *   - top-center SOSLAB brand
 *   - top-center instructional banner (Korean) explaining the FoV volume
 *     and current LiDAR — gives first-time viewers context
 *   - bottom-center controls hint (Korean)
 *   - bottom-left: live perf readout polled from window.__perfProbe (1 Hz)
 *   - center: crosshair dot
 */

import { useEffect, useState } from 'react'
import type { LidarSpec } from '../types'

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

export interface OverlayProps {
  spec?: LidarSpec
}

export default function Overlay({ spec }: OverlayProps) {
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

      {/* Instructional banner */}
      {spec && (
        <div
          style={{
            ...panel,
            top: 56,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 420,
            maxWidth: 'calc(100vw - 40px)',
            padding: '10px 14px',
            borderRadius: 8,
            background: 'rgba(20, 24, 32, 0.55)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            border: '1px solid rgba(255,255,255,0.08)',
            fontFamily: "'Noto Sans KR', system-ui, sans-serif",
            fontSize: 12,
            lineHeight: 1.6,
            textAlign: 'center',
            opacity: 0.92,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
            현재 LiDAR: {spec.displayName}
          </div>
          <div style={{ opacity: 0.88 }}>
            반투명 영역이 지금 스캔 중인 공간입니다.
          </div>
          <div style={{ opacity: 0.88 }}>
            화면의 점들은 이 LiDAR가 "본" 표면이에요.
          </div>
          <div style={{ opacity: 0.88 }}>
            바닥의 원은 1m, 3m, 5m, 10m 거리를 나타냅니다.
          </div>
          <div style={{ opacity: 0.75, fontSize: 11, marginTop: 4 }}>
            {spec.positioning}
          </div>
        </div>
      )}

      {/* Distance-ring legend — colors match DistanceRings.tsx RINGS[]. */}
      <div
        style={{
          ...panel,
          bottom: 16,
          right: 16,
          width: 130,
          padding: '8px 10px',
          borderRadius: 8,
          background: 'rgba(20, 24, 32, 0.55)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          border: '1px solid rgba(255,255,255,0.08)',
          fontFamily: "'Noto Sans KR', system-ui, sans-serif",
          fontSize: 11,
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
        }}
      >
        <div style={{ fontWeight: 600, opacity: 0.85, marginBottom: 2 }}>
          거리 기준
        </div>
        {[
          { color: '#4ade80', label: '1m 녹' },
          { color: '#60a5fa', label: '3m 청' },
          { color: '#fbbf24', label: '5m 황' },
          { color: '#f87171', label: '10m 적' },
        ].map((r) => (
          <div
            key={r.label}
            style={{ display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: r.color,
                boxShadow: '0 0 4px rgba(0,0,0,0.6)',
              }}
            />
            <span>{r.label}</span>
          </div>
        ))}
      </div>

      {/* Controls hint */}
      <div
        style={{
          ...panel,
          bottom: 20,
          left: '50%',
          transform: 'translateX(-50%)',
          fontSize: 12,
          opacity: 0.85,
          fontFamily: "'Noto Sans KR', system-ui, sans-serif",
          textAlign: 'center',
        }}
      >
        이동: WASD · 시점: 마우스 (캔버스 클릭 후) · ESC: 해제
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
