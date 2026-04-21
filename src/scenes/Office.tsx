/**
 * Office scene — indoor open-plan office.
 *
 * 15×15 floor, 4 walls 3m tall, 6 desks, 6 chairs, 2 bookshelves.
 * No ceiling so walkable camera can look down. Deterministic layout.
 */

import type { SpawnPoint } from '../types'

export const spawnPoint: SpawnPoint = [0, 0, 0]

// Desks: 1.5 wide × 0.8 tall × 0.75 deep — 6 desks in 2 rows
const DESKS: Array<{
  pos: [number, number, number]
  color: string
}> = [
  { pos: [-4.5, 0.4, -3.0], color: '#c8a87a' },
  { pos: [0.0, 0.4, -3.0], color: '#c8a87a' },
  { pos: [4.5, 0.4, -3.0], color: '#c8a87a' },
  { pos: [-4.5, 0.4, 3.0], color: '#b89868' },
  { pos: [0.0, 0.4, 3.0], color: '#b89868' },
  { pos: [4.5, 0.4, 3.0], color: '#b89868' },
]

// Chairs: smaller boxes behind each desk
const CHAIRS: Array<{ pos: [number, number, number] }> = [
  { pos: [-4.5, 0.25, -1.8] },
  { pos: [0.0, 0.25, -1.8] },
  { pos: [4.5, 0.25, -1.8] },
  { pos: [-4.5, 0.25, 4.2] },
  { pos: [0.0, 0.25, 4.2] },
  { pos: [4.5, 0.25, 4.2] },
]

// Bookshelves: tall narrow boxes against walls
const BOOKSHELVES: Array<{
  pos: [number, number, number]
  size: [number, number, number]
  color: string
}> = [
  { pos: [-6.6, 1.0, 0.0], size: [0.4, 2.0, 4.0], color: '#6b4f3a' },
  { pos: [6.6, 1.0, 0.0], size: [0.4, 2.0, 4.0], color: '#6b4f3a' },
]

// Desktop items at ~0.8m height (on top of 0.8m desks → actual y ≈ 0.95–1.05m)
// Gives 1–3m close-range geometry for lidars sampling near the viewer.
const DESK_ITEMS: Array<
  | { kind: 'monitor'; pos: [number, number, number] }
  | { kind: 'cup'; pos: [number, number, number] }
> = [
  { kind: 'monitor', pos: [-4.5, 1.1, -3.2] },
  { kind: 'monitor', pos: [0.0, 1.1, -3.2] },
  { kind: 'monitor', pos: [4.5, 1.1, 3.2] },
  { kind: 'cup', pos: [-4.0, 0.88, -3.0] },
  { kind: 'cup', pos: [0.5, 0.88, 3.0] },
  { kind: 'cup', pos: [4.0, 0.88, -2.8] },
]

// Walls: 4 thin boxes around 15×15 perimeter, 3m tall (no ceiling)
// North/South walls: 15m wide × 3m tall × 0.3m thick
// East/West walls: 15m deep × 3m tall × 0.3m thick
const WALLS: Array<{
  pos: [number, number, number]
  size: [number, number, number]
  color: string
}> = [
  // North wall
  { pos: [0, 1.5, -7.5], size: [15, 3, 0.3], color: '#d4c9b8' },
  // South wall
  { pos: [0, 1.5, 7.5], size: [15, 3, 0.3], color: '#d4c9b8' },
  // West wall
  { pos: [-7.5, 1.5, 0], size: [0.3, 3, 15], color: '#ccc0af' },
  // East wall
  { pos: [7.5, 1.5, 0], size: [0.3, 3, 15], color: '#ccc0af' },
]

export default function Office() {
  return (
    <group>
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 12, 5]} intensity={0.8} />

      {/* Floor 15×15 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[15, 15]} />
        <meshStandardMaterial color="#b0a090" />
      </mesh>

      {/* 1m grid overlay for spatial reference. */}
      <gridHelper args={[15, 15, '#666', '#3a3f4a']} position={[0, 0.01, 0]} />

      {/* Walls */}
      {WALLS.map((w, i) => (
        <mesh key={`wall-${i}`} position={w.pos}>
          <boxGeometry args={w.size} />
          <meshStandardMaterial color={w.color} />
        </mesh>
      ))}

      {/* Desks */}
      {DESKS.map((d, i) => (
        <mesh key={`desk-${i}`} position={d.pos}>
          <boxGeometry args={[1.5, 0.8, 0.75]} />
          <meshStandardMaterial color={d.color} />
        </mesh>
      ))}

      {/* Chairs */}
      {CHAIRS.map((c, i) => (
        <mesh key={`chair-${i}`} position={c.pos}>
          <boxGeometry args={[0.5, 0.5, 0.5]} />
          <meshStandardMaterial color="#5a6a7a" />
        </mesh>
      ))}

      {/* Bookshelves */}
      {BOOKSHELVES.map((b, i) => (
        <mesh key={`shelf-${i}`} position={b.pos}>
          <boxGeometry args={b.size} />
          <meshStandardMaterial color={b.color} />
        </mesh>
      ))}

      {/* Desktop items (monitors + cups) — close-range detail around 1m */}
      {DESK_ITEMS.map((it, i) => {
        if (it.kind === 'monitor') {
          return (
            <group key={`di-${i}`}>
              {/* Monitor screen */}
              <mesh position={it.pos}>
                <boxGeometry args={[0.5, 0.35, 0.05]} />
                <meshStandardMaterial color="#1f2937" />
              </mesh>
              {/* Monitor stand */}
              <mesh position={[it.pos[0], it.pos[1] - 0.22, it.pos[2]]}>
                <boxGeometry args={[0.08, 0.18, 0.08]} />
                <meshStandardMaterial color="#374151" />
              </mesh>
            </group>
          )
        }
        return (
          <mesh key={`di-${i}`} position={it.pos}>
            <cylinderGeometry args={[0.05, 0.05, 0.1, 10]} />
            <meshStandardMaterial color="#f3f4f6" />
          </mesh>
        )
      })}
    </group>
  )
}
