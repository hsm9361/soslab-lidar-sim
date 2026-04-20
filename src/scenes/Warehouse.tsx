/**
 * Warehouse scene — industrial storage facility.
 *
 * 25×25 concrete floor, 6 tall shelving units, cargo pallets/boxes,
 * 2 open bay doors (gaps) in the perimeter wall. Deterministic layout.
 */

import type { SpawnPoint } from '../types'

export const spawnPoint: SpawnPoint = [0, 0, 0]

// Shelving units: tall box stacks ~4m tall × 2m wide × 1m deep
// Two rows of 3 units each along the sides
const SHELVES: Array<{
  pos: [number, number, number]
  color: string
}> = [
  { pos: [-9.0, 2.0, -8.0], color: '#7a7a5a' },
  { pos: [-9.0, 2.0, 0.0], color: '#7a7a5a' },
  { pos: [-9.0, 2.0, 8.0], color: '#7a7a5a' },
  { pos: [9.0, 2.0, -8.0], color: '#6a7a6a' },
  { pos: [9.0, 2.0, 0.0], color: '#6a7a6a' },
  { pos: [9.0, 2.0, 8.0], color: '#6a7a6a' },
]

// Cargo pallets/boxes scattered on the floor — varied sizes
const CARGO: Array<{
  pos: [number, number, number]
  size: [number, number, number]
  color: string
}> = [
  { pos: [-3.0, 0.5, -5.0], size: [1.2, 1.0, 1.2], color: '#8b6914' },
  { pos: [-1.5, 0.5, -5.0], size: [1.2, 1.0, 1.2], color: '#7a5c10' },
  { pos: [-3.0, 1.5, -5.0], size: [1.2, 1.0, 1.2], color: '#9a7920' },
  { pos: [2.0, 0.5, -6.0], size: [1.5, 0.8, 1.0], color: '#8b6914' },
  { pos: [3.5, 0.5, -6.0], size: [1.5, 0.8, 1.0], color: '#7a5c10' },
  { pos: [-4.0, 0.5, 6.0], size: [1.0, 1.2, 1.5], color: '#9a7920' },
  { pos: [5.0, 0.5, 4.0], size: [1.2, 0.6, 1.2], color: '#8b6914' },
  { pos: [5.0, 1.1, 4.0], size: [1.2, 0.6, 1.2], color: '#7a5c10' },
  { pos: [0.0, 0.5, 8.0], size: [2.0, 1.0, 1.0], color: '#6b5010' },
]

// Perimeter walls — 4 sides with gaps (bay doors) on south wall
// Wall sections: height 5m, thickness 0.4m
// North wall: full 25m
// West wall: full 25m
// East wall: full 25m
// South wall: split into 2 sections leaving a 4m gap in the middle (bay door)
const WALL_SECTIONS: Array<{
  pos: [number, number, number]
  size: [number, number, number]
  color: string
}> = [
  // North wall (full)
  { pos: [0, 2.5, -12.5], size: [25, 5, 0.4], color: '#9a9a8a' },
  // West wall (full)
  { pos: [-12.5, 2.5, 0], size: [0.4, 5, 25], color: '#8a9a8a' },
  // East wall (full)
  { pos: [12.5, 2.5, 0], size: [0.4, 5, 25], color: '#8a9a8a' },
  // South wall left section (before bay door gap at x=-2..2)
  { pos: [-7.7, 2.5, 12.5], size: [10.6, 5, 0.4], color: '#9a9a8a' },
  // South wall right section
  { pos: [7.7, 2.5, 12.5], size: [10.6, 5, 0.4], color: '#9a9a8a' },
]

export default function Warehouse() {
  return (
    <group>
      <ambientLight intensity={0.4} />
      <directionalLight position={[10, 18, 5]} intensity={0.85} />
      {/* Additional fill light from opposite side for industrial feel */}
      <directionalLight position={[-8, 12, -8]} intensity={0.3} color="#a0b0c0" />

      {/* Concrete floor 25×25 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[25, 25]} />
        <meshStandardMaterial color="#707060" />
      </mesh>

      {/* Perimeter walls with bay door gaps */}
      {WALL_SECTIONS.map((w, i) => (
        <mesh key={`wall-${i}`} position={w.pos}>
          <boxGeometry args={w.size} />
          <meshStandardMaterial color={w.color} />
        </mesh>
      ))}

      {/* Shelving units: 4m tall × 2m wide × 1m deep */}
      {SHELVES.map((s, i) => (
        <mesh key={`shelf-${i}`} position={s.pos}>
          <boxGeometry args={[2.0, 4.0, 1.0]} />
          <meshStandardMaterial color={s.color} />
        </mesh>
      ))}

      {/* Cargo pallets and boxes */}
      {CARGO.map((c, i) => (
        <mesh key={`cargo-${i}`} position={c.pos}>
          <boxGeometry args={c.size} />
          <meshStandardMaterial color={c.color} />
        </mesh>
      ))}
    </group>
  )
}
