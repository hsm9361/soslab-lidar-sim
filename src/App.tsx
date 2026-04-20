/**
 * App root — multi-LiDAR / multi-scene wiring.
 *
 * Responsibilities:
 *   - WebGL2 gate (plan §6) with Korean fallback message.
 *   - Persisted selection state (lidar id, scene id) via useLocalStorage.
 *   - Resolve the active LidarSpec and Scene from registries, guarding
 *     against stale localStorage ids (fall back to ML-A-60 / Intersection).
 *   - Drive a single Canvas, a single PointCloud, and dispatch to the
 *     correct sampler via `useLidarSimulation`.
 *   - Render the DOM overlay + selectors + spec panel.
 */

import { useMemo, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import WasdControls from './controls/WasdControls'
import PointCloud, { type PointCloudHandle } from './simulation/PointCloud'
import { useLidarSimulation } from './simulation/useLidarSimulation'
import LidarFoVVolume from './simulation/LidarFoVVolume'
import DistanceRings from './scenes/DistanceRings'
import { usePerfProbe } from './perfProbe'
import Overlay from './ui/Overlay'
import LidarSelector from './ui/LidarSelector'
import SpecPanel from './ui/SpecPanel'
import SceneSelector from './ui/SceneSelector'
import specsJson from './lidars/specs.json'
import { SUPPORTED_IDS } from './lidars/supported'
import { colorForLidar } from './lidars/colors'
import { SCENES } from './scenes'
import type { LidarSpec } from './types'
import { EYE_HEIGHT } from './constants'
import { useLocalStorage } from './useLocalStorage'

const ALL_SPECS = specsJson as LidarSpec[]
const SUPPORTED_SET = new Set<string>(SUPPORTED_IDS)
const DEFAULT_LIDAR_ID = 'ML-A-60'
const DEFAULT_SCENE_ID = 'intersection'

function detectWebGL2(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!canvas.getContext('webgl2')
  } catch {
    return false
  }
}

/**
 * In-canvas driver: mounts the selected scene, the WASD controls, the shared
 * PointCloud, and wires `useLidarSimulation` to the active spec.
 *
 * Key keeps the driver remounted across spec changes — simpler lifecycle than
 * hot-swapping the sampler in place, and guarantees stale frames cannot leak
 * from the previous lidar.
 */
function SimulationScene({
  spec,
  sceneId,
  color,
  lidarId,
}: {
  spec: LidarSpec
  sceneId: string
  color: string
  lidarId: string
}) {
  const pcRef = useRef<PointCloudHandle>(null)
  const { pointCount } = useLidarSimulation(spec, pcRef)

  const SceneComponent = useMemo(() => {
    const found = SCENES.find((s) => s.id === sceneId) ?? SCENES[0]!
    return found.component
  }, [sceneId])

  return (
    <>
      <SceneComponent />
      <DistanceRings />
      <WasdControls />
      <LidarFoVVolume spec={spec} lidarId={lidarId} />
      <PointCloud
        ref={pcRef}
        color={color}
        activeCount={pointCount}
      />
      {/* Scene-agnostic lighting + depth cue. Scene files also ship their own
          lights, but these give reliable mid-tone shading + distance fog so
          geometry reads as 3D and point clouds pop against the background. */}
      <hemisphereLight intensity={0.8} color="#b8d4ff" groundColor="#5a5040" />
      <directionalLight position={[10, 20, 5]} intensity={0.6} />
      <fog attach="fog" args={['#2a3040', 20, 120]} />
    </>
  )
}

/** Tiny R3F-only child so we can call the useFrame-based perf probe hook. */
function PerfProbeDriver() {
  usePerfProbe()
  return null
}

export default function App() {
  const webgl2 = useMemo(() => detectWebGL2(), [])

  const [lidarId, setLidarId] = useLocalStorage<string>(
    'lidarId',
    DEFAULT_LIDAR_ID,
  )
  const [sceneId, setSceneId] = useLocalStorage<string>(
    'sceneId',
    DEFAULT_SCENE_ID,
  )

  // Guard against stale localStorage values (e.g. a spec id that was later
  // removed or flipped to unsupported). Always fall back to the default.
  const activeLidarId = SUPPORTED_SET.has(lidarId) ? lidarId : DEFAULT_LIDAR_ID
  const spec = useMemo<LidarSpec>(() => {
    const found = ALL_SPECS.find((s) => s.id === activeLidarId)
    if (!found) {
      const fallback = ALL_SPECS.find((s) => s.id === DEFAULT_LIDAR_ID)
      if (!fallback) {
        throw new Error(
          `${DEFAULT_LIDAR_ID} spec missing from specs.json`,
        )
      }
      return fallback
    }
    return found
  }, [activeLidarId])

  const scene = useMemo(
    () => SCENES.find((s) => s.id === sceneId) ?? SCENES[0]!,
    [sceneId],
  )
  const activeSceneId = scene.id

  const color = useMemo(() => colorForLidar(activeLidarId), [activeLidarId])

  const sceneOptions = useMemo(
    () => SCENES.map((s) => ({ id: s.id, displayName: s.displayName })),
    [],
  )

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

  // Scene key forces Canvas camera to reset when the scene changes so the
  // viewer spawns at the new scene's spawnPoint.
  return (
    <>
      <Canvas
        key={activeSceneId}
        gl={{ antialias: false }}
        // Cap DPR at 1.5 so Retina (2.0) screens don't render 4× the pixels.
        // Fill rate drop ≈ 22% with near-zero perceptual loss for this scene.
        dpr={[1, 1.5]}
        // R3F auto-throttles rendering when FPS drops — scales the effective
        // DPR down toward `min` until the frame budget recovers.
        performance={{ min: 0.5 }}
        camera={{
          position: [scene.spawnPoint[0], EYE_HEIGHT, scene.spawnPoint[2] + 5],
          // 95° ultrawide player FOV — wider periphery, less motion-induced
          // "jittery" feel the user reported at 75°. Sampler cameras in
          // src/simulation/* are unaffected and stay at spec FoV.
          fov: 95,
          near: 0.1,
          far: 500,
        }}
        style={{
          position: 'absolute',
          inset: 0,
          background: '#2a3040',
        }}
      >
        <SimulationScene
          key={activeLidarId}
          spec={spec}
          sceneId={activeSceneId}
          color={color}
          lidarId={activeLidarId}
        />
        <PerfProbeDriver />
      </Canvas>
      <Overlay spec={spec} />
      <LidarSelector value={activeLidarId} onChange={setLidarId} />
      <SpecPanel spec={spec} />
      <SceneSelector
        value={activeSceneId}
        onChange={setSceneId}
        scenes={sceneOptions}
      />
    </>
  )
}
