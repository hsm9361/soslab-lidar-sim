/**
 * Parking scene — compact outdoor asphalt parking lot (15×15m).
 *
 * 3×3 grid of parked cars, parking stripes, lampposts. Deterministic layout.
 */

import type { SpawnPoint } from '../types'

export const spawnPoint: SpawnPoint = [0, 0, 0]

// 3×3 grid of parked cars; each car is ~2.0×1.4×4.5m, spaced 4m apart.
// Grid centered on origin: rows/cols at x,z ∈ {-4, 0, 4}.
const CARS: Array<{
  pos: [number, number, number]
  color: string
}> = [
  { pos: [-4, 0.7, -4], color: '#c0392b' },
  { pos: [0, 0.7, -4], color: '#2980b9' },
  { pos: [4, 0.7, -4], color: '#27ae60' },

  { pos: [-4, 0.7, 0], color: '#8e44ad' },
  { pos: [0, 0.7, 0], color: '#e67e22' },
  { pos: [4, 0.7, 0], color: '#7f8c8d' },

  { pos: [-4, 0.7, 4], color: '#2c3e50' },
  { pos: [0, 0.7, 4], color: '#e74c3c' },
  { pos: [4, 0.7, 4], color: '#1abc9c' },
]

// Thin white parking line stripes on the ground (along X axis between car rows).
const STRIPES: Array<{
  pos: [number, number, number]
  size: [number, number, number]
}> = [
  { pos: [0, 0.01, -2.0], size: [15, 0.02, 0.12] },
  { pos: [0, 0.01, 2.0], size: [15, 0.02, 0.12] },
]

// Lampposts at corners of the 15×15 lot.
const LAMPPOSTS: Array<{ pos: [number, number, number] }> = [
  { pos: [-7.0, 2.0, -7.0] },
  { pos: [7.0, 2.0, -7.0] },
  { pos: [-7.0, 2.0, 7.0] },
  { pos: [7.0, 2.0, 7.0] },
]

export default function Parking() {
  return (
    <group>
      <ambientLight intensity={0.5} />
      <directionalLight position={[8, 15, 8]} intensity={0.9} />

      {/* Asphalt ground 15×15 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[15, 15]} />
        <meshStandardMaterial color="#2c2c2c" />
      </mesh>

      {/* 1m grid overlay for spatial reference. */}
      <gridHelper args={[15, 15, '#666', '#3a3f4a']} position={[0, 0.015, 0]} />

      {/* Parked cars — simple boxes ~2.0×1.4×4.5m */}
      {CARS.map((car, i) => (
        <mesh key={`car-${i}`} position={car.pos}>
          <boxGeometry args={[2.0, 1.4, 4.5]} />
          <meshStandardMaterial color={car.color} />
        </mesh>
      ))}

      {/* Parking line stripes */}
      {STRIPES.map((s, i) => (
        <mesh key={`stripe-${i}`} position={s.pos}>
          <boxGeometry args={s.size} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      ))}

      {/* Lampposts: thin cylinder pole + small sphere lamp head */}
      {LAMPPOSTS.map((lp, i) => (
        <group key={`lamp-${i}`}>
          <mesh position={lp.pos}>
            <cylinderGeometry args={[0.1, 0.1, 4, 8]} />
            <meshStandardMaterial color="#888888" />
          </mesh>
          <mesh position={[lp.pos[0], lp.pos[1] + 2.1, lp.pos[2]]}>
            <sphereGeometry args={[0.25, 8, 6]} />
            <meshStandardMaterial color="#ffffcc" emissive="#ffffaa" emissiveIntensity={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
