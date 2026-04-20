/**
 * LidarFoVVolume — renders a semi-transparent volume showing the active
 * LiDAR's field of view so the user can SEE how ML-A-60 (narrow 60°) differs
 * from ML-U-190 (wide 190°) or GL-5 (2D 270° ring).
 *
 * The volume is pinned to the camera each frame (eye-height LiDAR origin)
 * so it always represents "what the sensor is currently scanning".
 *
 * Shape selection:
 *   - 3D narrow/medium (fovH ≤ 120): elliptical cone oriented along camera
 *     forward (apex at eye), vertical scale encodes fovV vs fovH.
 *   - 3D wide (fovH > 120): forward-facing hemisphere approximation.
 *   - 2D: thin flat disk (ring) at eye-height, arc length = fovH.
 */

import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, DoubleSide, Group } from 'three'
import type { LidarSpec } from '../types'
import { colorForLidar } from '../lidars/colors'

const DEG2RAD = Math.PI / 180

export interface LidarFoVVolumeProps {
  spec: LidarSpec
  lidarId: string
}

export default function LidarFoVVolume({ spec, lidarId }: LidarFoVVolumeProps) {
  const { camera } = useThree()
  const groupRef = useRef<Group>(null)

  const color = useMemo(() => colorForLidar(lidarId), [lidarId])

  // Track camera pose every frame so the volume follows the viewer.
  // Position snaps (no visual tearing), but rotation is slerp'd toward the
  // camera orientation with factor 0.25 — kills the "snappy / jittery" feel
  // the user reported ("너무 깜빡깜빡 거려") by giving the volume a slight
  // trailing follow instead of rigid 1:1 tracking.
  useFrame(() => {
    const g = groupRef.current
    if (!g) return
    g.position.copy(camera.position)
    g.quaternion.slerp(camera.quaternion, 0.25)
  })

  // Visualization range is clamped so extreme ranges don't fill the whole
  // scene — the goal is "illustrate FoV shape", not "draw full detection
  // sphere". 30 m is roughly the diameter of our test scenes.
  if (spec.kind === '2d') {
    const radius = Math.min(spec.rangeMax_m, 20)
    const thetaLength = spec.fovH_deg * DEG2RAD
    const thetaStart = -thetaLength / 2
    return (
      <group ref={groupRef}>
        {/* Thin disk in the horizontal plane; 2D lidar sweeps XZ around its
            vertical axis. We rotate a ring by -π/2 on X so its normal is +Y.
            thetaStart offset with -π/2 so arc opens toward camera forward (-Z). */}
        <mesh rotation={[-Math.PI / 2, 0, -Math.PI / 2]}>
          <ringGeometry
            args={[0, radius, 64, 1, thetaStart, thetaLength]}
          />
          <meshBasicMaterial
            color={color}
            transparent
            opacity={0.05}
            depthWrite={false}
            side={DoubleSide}
            blending={AdditiveBlending}
          />
        </mesh>
      </group>
    )
  }

  // 3D path
  if (spec.fovH_deg > 120) {
    // Wide / hemispherical (e.g. ML-U-190). Use a forward-facing half-sphere.
    const radius = Math.min(spec.rangeMax_m, 20)
    // phiStart=0, phiLength=π gives a hemisphere; rotate so the flat side
    // faces backward and the dome opens toward camera forward (-Z).
    return (
      <group ref={groupRef}>
        <mesh rotation={[0, 0, 0]}>
          {/* 16 width / 8 height segments — halved from 32/16 for perf.
              The volume is semi-transparent at opacity 0.025 so the loss
              of silhouette smoothness is imperceptible. */}
          <sphereGeometry
            args={[radius, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]}
          />
          <meshBasicMaterial
            color={color}
            transparent
            opacity={0.025}
            depthWrite={false}
            side={DoubleSide}
            blending={AdditiveBlending}
          />
        </mesh>
      </group>
    )
  }

  // Narrow / medium 3D — elliptical cone aimed along -Z (camera forward).
  const height = Math.min(spec.rangeMax_m, 30)
  const halfH = (spec.fovH_deg / 2) * DEG2RAD
  const baseRadius = height * Math.tan(halfH)
  // Vertical scale approximates fovV / fovH so a narrow-vertical spec gets a
  // flatter wedge. Guard against fovV=0 (2D already handled) and absurdly
  // small numbers.
  const halfV = (Math.max(spec.fovV_deg, 1) / 2) * DEG2RAD
  const verticalScale = Math.tan(halfV) / Math.max(Math.tan(halfH), 1e-3)

  return (
    <group ref={groupRef}>
      {/* Three.js cone apex is +Y, base at -Y. Rotate -π/2 on X so apex points
          toward -Z (camera forward); then translate so apex sits at origin
          (-height/2 along local +Z after rotation = camera-forward). */}
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <mesh
          position={[0, -height / 2, 0]}
          scale={[1, 1, verticalScale]}
        >
          {/* 16 radial segments — halved from 32 for perf; the cone is nearly
              transparent (opacity 0.025) so the facet count is invisible. */}
          <coneGeometry args={[baseRadius, height, 16, 1, true]} />
          <meshBasicMaterial
            color={color}
            transparent
            opacity={0.025}
            depthWrite={false}
            side={DoubleSide}
            blending={AdditiveBlending}
          />
        </mesh>
      </group>
    </group>
  )
}
