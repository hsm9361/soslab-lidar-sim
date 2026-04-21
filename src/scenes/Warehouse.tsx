/**
 * Warehouse scene — compact industrial storage facility (18×18m).
 *
 * 18×18 concrete floor, 6 tall shelving units (tighter spacing), cargo
 * pallets/boxes with close-range clutter (1–3m from spawn),
 * 2 open bay doors (gaps) in the perimeter wall. Deterministic layout.
 */

import type { SpawnPoint } from '../types'

export const spawnPoint: SpawnPoint = [0, 0, 0]

// Shelving units: tall box stacks ~4m tall × 2m wide × 1m deep.
// Two rows of 3 units each along the sides, tightened from the old 25m layout.
const SHELVES: Array<{
  pos: [number, number, number]
  color: string
}> = [
  { pos: [-6.5, 2.0, -5.5], color: '#7a7a5a' },
  { pos: [-6.5, 2.0, 0.0], color: '#7a7a5a' },
  { pos: [-6.5, 2.0, 5.5], color: '#7a7a5a' },
  { pos: [6.5, 2.0, -5.5], color: '#6a7a6a' },
  { pos: [6.5, 2.0, 0.0], color: '#6a7a6a' },
  { pos: [6.5, 2.0, 5.5], color: '#6a7a6a' },
]

// Cargo pallets/boxes — includes 3–4 close-range (1–3m from spawn) items.
const CARGO: Array<{
  pos: [number, number, number]
  size: [number, number, number]
  color: string
}> = [
  // Close-range cluster (1–3m from spawn at origin)
  { pos: [1.6, 0.4, 1.2], size: [0.8, 0.8, 0.8], color: '#8b6914' },
  { pos: [-1.8, 0.4, 1.5], size: [0.7, 0.8, 0.7], color: '#7a5c10' },
  { pos: [2.0, 0.3, -2.2], size: [1.0, 0.6, 0.8], color: '#9a7920' },
  { pos: [-2.3, 0.5, -1.5], size: [0.9, 1.0, 0.9], color: '#6b5010' },
  // Mid range (3–6m)
  { pos: [3.5, 0.5, -4.2], size: [1.2, 1.0, 1.2], color: '#8b6914' },
  { pos: [-4.0, 0.5, 4.0], size: [1.0, 1.0, 1.5], color: '#7a5c10' },
  { pos: [4.2, 0.5, 3.8], size: [1.2, 1.0, 1.2], color: '#9a7920' },
  { pos: [4.2, 1.5, 3.8], size: [1.2, 1.0, 1.2], color: '#8b6914' },
  { pos: [0.0, 0.5, 6.0], size: [2.0, 1.0, 1.0], color: '#6b5010' },
]

// Perimeter walls — 4 sides with a gap (bay door) on the south wall.
// 18×18 footprint → walls at ±9. Height 5m, thickness 0.4m.
// Bay door gap width ≈ 3m centered on x=0.
const WALL_SECTIONS: Array<{
  pos: [number, number, number]
  size: [number, number, number]
  color: string
}> = [
  // North wall (full)
  { pos: [0, 2.5, -9], size: [18, 5, 0.4], color: '#9a9a8a' },
  // West wall (full)
  { pos: [-9, 2.5, 0], size: [0.4, 5, 18], color: '#8a9a8a' },
  // East wall (full)
  { pos: [9, 2.5, 0], size: [0.4, 5, 18], color: '#8a9a8a' },
  // South wall left section (before bay door gap at x=-1.5..1.5)
  { pos: [-5.25, 2.5, 9], size: [7.5, 5, 0.4], color: '#9a9a8a' },
  // South wall right section
  { pos: [5.25, 2.5, 9], size: [7.5, 5, 0.4], color: '#9a9a8a' },
]

export default function Warehouse() {
  return (
    <group>
      <ambientLight intensity={0.4} />
      <directionalLight position={[10, 18, 5]} intensity={0.85} />
      {/* Additional fill light from opposite side for industrial feel */}
      <directionalLight position={[-8, 12, -8]} intensity={0.3} color="#a0b0c0" />

      {/* Concrete floor 18×18 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[18, 18]} />
        <meshStandardMaterial color="#707060" />
      </mesh>

      {/* 1m grid overlay for spatial reference. */}
      <gridHelper args={[18, 18, '#666', '#3a3f4a']} position={[0, 0.01, 0]} />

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
