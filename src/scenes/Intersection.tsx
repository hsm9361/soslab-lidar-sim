/**
 * Intersection scene — MVP procedural geometry.
 *
 * Ground plane + scattered boxes (buildings) + spheres/cylinders (obstacles).
 * Deterministic layout via hard-coded values so lidar points stay reproducible.
 */

import type { SpawnPoint } from '../types'

export const spawnPoint: SpawnPoint = [0, 0, 0]

// Hand-picked deterministic layout (avoids PRNG non-determinism).
const BUILDINGS: Array<{
  pos: [number, number, number]
  size: [number, number, number]
  color: string
}> = [
  { pos: [-10, 1.5, -8], size: [4, 3, 4], color: '#8b8f9a' },
  { pos: [12, 2.0, -10], size: [5, 4, 3], color: '#a0714f' },
  { pos: [-14, 1.0, 10], size: [3, 2, 5], color: '#6b7a8f' },
  { pos: [8, 2.5, 12], size: [4, 5, 4], color: '#b07a5c' },
  { pos: [0, 1.25, -18], size: [6, 2.5, 3], color: '#7a8a7a' },
  { pos: [-18, 1.5, 0], size: [3, 3, 6], color: '#9a8f70' },
]

const OBSTACLES: Array<
  | { kind: 'sphere'; pos: [number, number, number]; radius: number; color: string }
  | {
      kind: 'cylinder'
      pos: [number, number, number]
      radius: number
      height: number
      color: string
    }
> = [
  { kind: 'sphere', pos: [3, 0.6, -3], radius: 0.6, color: '#c0392b' },
  { kind: 'sphere', pos: [-4, 0.8, 4], radius: 0.8, color: '#2980b9' },
  {
    kind: 'cylinder',
    pos: [6, 1.5, 2],
    radius: 0.3,
    height: 3,
    color: '#27ae60',
  },
  {
    kind: 'cylinder',
    pos: [-6, 1.5, -4],
    radius: 0.3,
    height: 3,
    color: '#27ae60',
  },
]

export default function Intersection() {
  return (
    <group>
      {/* Ambient + directional light for minimal shading */}
      <ambientLight intensity={0.45} />
      <directionalLight position={[10, 20, 10]} intensity={0.9} />

      {/* Ground plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[50, 50]} />
        <meshStandardMaterial color="#3a3d42" />
      </mesh>

      {/* Buildings */}
      {BUILDINGS.map((b, i) => (
        <mesh key={`b-${i}`} position={b.pos}>
          <boxGeometry args={b.size} />
          <meshStandardMaterial color={b.color} />
        </mesh>
      ))}

      {/* Obstacles */}
      {OBSTACLES.map((o, i) => {
        if (o.kind === 'sphere') {
          return (
            <mesh key={`o-${i}`} position={o.pos}>
              <sphereGeometry args={[o.radius, 16, 12]} />
              <meshStandardMaterial color={o.color} />
            </mesh>
          )
        }
        return (
          <mesh key={`o-${i}`} position={o.pos}>
            <cylinderGeometry args={[o.radius, o.radius, o.height, 12]} />
            <meshStandardMaterial color={o.color} />
          </mesh>
        )
      })}
    </group>
  )
}
