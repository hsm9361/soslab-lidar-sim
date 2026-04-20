/**
 * Parking scene — outdoor asphalt parking lot.
 *
 * 20×20 asphalt ground, 4×4 grid of parked cars (boxes), parking stripes,
 * lampposts. Deterministic layout via hard-coded values.
 */

import type { SpawnPoint } from '../types'

export const spawnPoint: SpawnPoint = [0, 0, 0]

// 4×4 grid of parked cars; each cell is ~4.5m long, 2.5m wide, spaced evenly.
// Grid starts at x=-7.5, z=-7.5 with 5m spacing in each axis.
const CARS: Array<{
  pos: [number, number, number]
  color: string
}> = [
  { pos: [-7.5, 0.7, -7.5], color: '#c0392b' },
  { pos: [-2.5, 0.7, -7.5], color: '#2980b9' },
  { pos: [2.5, 0.7, -7.5], color: '#27ae60' },
  { pos: [7.5, 0.7, -7.5], color: '#8e44ad' },

  { pos: [-7.5, 0.7, -2.5], color: '#e67e22' },
  { pos: [-2.5, 0.7, -2.5], color: '#7f8c8d' },
  { pos: [2.5, 0.7, -2.5], color: '#2c3e50' },
  { pos: [7.5, 0.7, -2.5], color: '#e74c3c' },

  { pos: [-7.5, 0.7, 2.5], color: '#1abc9c' },
  { pos: [-2.5, 0.7, 2.5], color: '#d35400' },
  { pos: [2.5, 0.7, 2.5], color: '#95a5a6' },
  { pos: [7.5, 0.7, 2.5], color: '#16a085' },

  { pos: [-7.5, 0.7, 7.5], color: '#f39c12' },
  { pos: [-2.5, 0.7, 7.5], color: '#3498db' },
  { pos: [2.5, 0.7, 7.5], color: '#9b59b6' },
  { pos: [7.5, 0.7, 7.5], color: '#e74c3c' },
]

// Thin white parking line stripes on the ground (along Z axis between car rows)
const STRIPES: Array<{
  pos: [number, number, number]
  size: [number, number, number]
}> = [
  { pos: [0, 0.01, -5.0], size: [20, 0.02, 0.15] },
  { pos: [0, 0.01, 0.0], size: [20, 0.02, 0.15] },
  { pos: [0, 0.01, 5.0], size: [20, 0.02, 0.15] },
]

// Lampposts: vertical cylinders 4m tall
const LAMPPOSTS: Array<{ pos: [number, number, number] }> = [
  { pos: [-9.5, 2.0, -9.5] },
  { pos: [9.5, 2.0, -9.5] },
  { pos: [-9.5, 2.0, 9.5] },
  { pos: [9.5, 2.0, 9.5] },
]

export default function Parking() {
  return (
    <group>
      <ambientLight intensity={0.5} />
      <directionalLight position={[8, 15, 8]} intensity={0.9} />

      {/* Asphalt ground 20×20 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#2c2c2c" />
      </mesh>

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
