/**
 * App root — MVP wiring.
 *
 * Canvas: Intersection scene + WASD controls + ML-A-60 point cloud.
 * DOM: Overlay HUD.
 *
 * WebGL2 gate: if unsupported, show fallback message instead of canvas.
 */

import { useRef, useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import Intersection, { spawnPoint } from './scenes/Intersection'
import WasdControls from './controls/WasdControls'
import PointCloud, { type PointCloudHandle } from './simulation/PointCloud'
import { useLidarSimulation } from './simulation/useLidarSimulation'
import Overlay from './ui/Overlay'
import specsJson from './lidars/specs.json'
import type { LidarSpec } from './types'
import { EYE_HEIGHT } from './constants'

function detectWebGL2(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!canvas.getContext('webgl2')
  } catch {
    return false
  }
}

function LidarScene({ spec }: { spec: LidarSpec }) {
  const pcRef = useRef<PointCloudHandle>(null)
  useLidarSimulation(spec, pcRef)
  return (
    <>
      <Intersection />
      <WasdControls />
      <PointCloud ref={pcRef} />
    </>
  )
}

export default function App() {
  const webgl2 = useMemo(() => detectWebGL2(), [])

  const spec = useMemo<LidarSpec>(() => {
    const found = (specsJson as LidarSpec[]).find((s) => s.id === 'ML-A-60')
    if (!found) throw new Error('ML-A-60 spec missing from specs.json')
    return found
  }, [])

  if (!webgl2) {
    return (
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0a0a0a',
          color: 'rgba(255,255,255,0.9)',
          fontFamily: "'Noto Sans KR', system-ui, sans-serif",
          textAlign: 'center',
          padding: 40,
        }}
      >
        <div>
          <h1 style={{ margin: '0 0 12px' }}>WebGL2 required</h1>
          <p style={{ opacity: 0.8 }}>
            이 시뮬레이터는 WebGL2를 지원하는 최신 브라우저에서 실행됩니다.
          </p>
        </div>
      </div>
    )
  }

  return (
    <>
      <Canvas
        gl={{ antialias: false }}
        camera={{
          position: [spawnPoint[0], EYE_HEIGHT, spawnPoint[2] + 5],
          fov: 75,
          near: 0.1,
          far: 500,
        }}
        style={{
          position: 'absolute',
          inset: 0,
          background: '#1a1d22',
        }}
      >
        <LidarScene spec={spec} />
      </Canvas>
      <Overlay spec={spec} />
    </>
  )
}
