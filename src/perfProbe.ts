/**
 * perfProbe — rolling frame-time statistics exposed at `window.__perfProbe`.
 *
 * Mount once inside the <Canvas>. It samples `delta` from useFrame into a
 * PERF_SAMPLE_COUNT ring buffer and re-publishes p95/avg/min each second.
 *
 * Consumers:
 *   - leva dev panel reads window.__perfProbe for live HUD
 *   - Playwright perf harness (plan §12c) assertions
 */

import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { PERF_SAMPLE_COUNT } from './constants'
import type { PerfProbeSnapshot } from './types'

export function usePerfProbe(): void {
  const ring = useRef(new Float32Array(PERF_SAMPLE_COUNT))
  const idx = useRef(0)
  const filled = useRef(0)
  const lastPublishMs = useRef(0)

  useFrame((_, delta) => {
    const dtMs = delta * 1000
    ring.current[idx.current] = dtMs
    idx.current = (idx.current + 1) % PERF_SAMPLE_COUNT
    if (filled.current < PERF_SAMPLE_COUNT) filled.current += 1

    const nowMs = performance.now()
    if (nowMs - lastPublishMs.current < 500) return
    lastPublishMs.current = nowMs

    const n = filled.current
    if (n === 0) return

    // Copy populated prefix for sort without mutating ring.
    const sample = new Float32Array(n)
    sample.set(ring.current.subarray(0, n))
    sample.sort()
    const p95 = sample[Math.floor(n * 0.95)] ?? 0

    let sum = 0
    let maxDt = 0
    for (let i = 0; i < n; i++) {
      const v = sample[i] ?? 0
      sum += v
      if (v > maxDt) maxDt = v
    }
    const avg = sum / n
    const avgFps = avg > 0 ? 1000 / avg : 0
    const minFps = maxDt > 0 ? 1000 / maxDt : 0

    const snap: PerfProbeSnapshot = {
      p95FrameTimeMs: p95,
      avgFps,
      minFps,
    }
    window.__perfProbe = snap
  })

  useEffect(() => {
    return () => {
      // Leave last snapshot in place on unmount — useful for tests.
    }
  }, [])
}
