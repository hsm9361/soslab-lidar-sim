/**
 * DistanceRings — ground-plane distance reference.
 *
 * Draws concentric colored rings centered on the player each frame so the
 * viewer can estimate scale ("this point is ~10m away"). Color coding
 * matches the Overlay legend (1m/3m/5m/10m).
 *
 * Rings are rendered just above the ground (y=0.02) with depthTest disabled
 * so they stay visible over terrain. Follows the camera on the XZ plane via
 * useFrame; the player's Y is ignored so rings always live on the ground.
 *
 * No labels: the ring colors + Overlay legend are enough, and SDF-text labels
 * were measurably expensive (rebuilt per frame via drei/Text).
 */

import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Group } from 'three'

const RINGS: Array<{ radius: number; color: string }> = [
  { radius: 1, color: '#4ade80' },
  { radius: 3, color: '#60a5fa' },
  { radius: 5, color: '#fbbf24' },
  { radius: 10, color: '#f87171' },
]

export interface DistanceRingsProps {
  enabled?: boolean
}

export default function DistanceRings({ enabled = true }: DistanceRingsProps) {
  const groupRef = useRef<Group>(null)
  const { camera } = useThree()

  useFrame(() => {
    const g = groupRef.current
    if (!g) return
    // Follow player on XZ only — rings always sit on the ground.
    g.position.x = camera.position.x
    g.position.z = camera.position.z
    g.position.y = 0.02
  })

  if (!enabled) return null

  return (
    <group ref={groupRef}>
      {RINGS.map(({ radius, color }) => (
        <mesh key={radius} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[radius - 0.02, radius + 0.02, 128]} />
          <meshBasicMaterial
            color={color}
            transparent
            opacity={0.6}
            depthTest={false}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  )
}
