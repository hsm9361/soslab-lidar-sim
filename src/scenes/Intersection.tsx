/**
 * Intersection scene — compact urban intersection (20×20m).
 *
 * Densified close-range geometry so LiDAR FoV/range differences are visually
 * obvious. Objects arranged in concentric bands:
 *   - Inner ring  (0.5–3m): small street furniture (cones, signage, hydrant,
 *     bench, bike rack) — visible in GL-5 (9m) and ML-U-190 (12m) alike.
 *   - Mid ring    (3–7m):  small vehicles, kiosk booth, streetlamp.
 *   - Outer ring  (7–12m): buildings / walls — fill ML-U range.
 *   - Far         (12–20m): taller buildings for ML-A-60 (200m range).
 *
 * Heights range 0.3m to 4m so vertical FoV differences (ML-A narrow vs ML-U
 * wide) are perceptible. Deterministic hard-coded layout — no PRNG.
 */

import type { SpawnPoint } from '../types'
import Npcs from './Npcs'

export const spawnPoint: SpawnPoint = [0, 0, 0]

// ─── Inner ring (0.5–3m): low street furniture ──────────────────────────────
// Traffic cones, small signage posts, fire hydrant, low bench, bike rack.
// Heights 0.3–1.2m — sits squarely in close-range lidar shells.
const INNER_CONES: Array<{ pos: [number, number, number] }> = [
  { pos: [1.2, 0.3, 0.8] },
  { pos: [-1.0, 0.3, 1.5] },
  { pos: [0.6, 0.3, -1.8] },
  { pos: [-1.8, 0.3, -0.6] },
]

const INNER_SIGN: Array<{ pos: [number, number, number] }> = [
  { pos: [2.3, 0.8, 1.6] }, // signpost
  { pos: [-2.4, 0.8, -1.4] },
]

// Fire hydrant (short squat cylinder + cap)
const HYDRANT_POS: [number, number, number] = [2.0, 0.45, -2.2]

// Low bench (thin box)
const BENCH_POS: [number, number, number] = [-2.6, 0.45, 2.2]

// Bike rack (row of 3 short posts)
const BIKE_RACK_POSTS: Array<{ pos: [number, number, number] }> = [
  { pos: [2.8, 0.5, -0.4] },
  { pos: [2.8, 0.5, 0.0] },
  { pos: [2.8, 0.5, 0.4] },
]

// ─── Mid ring (3–7m): small vehicles + kiosk + streetlamp ───────────────────
// NPCs (pedestrians & cars) live in this band via Npcs.tsx.
const MID_STATIC_CARS: Array<{
  pos: [number, number, number]
  color: string
  rot: number
}> = [
  { pos: [5.5, 0.7, 1.5], color: '#2980b9', rot: 0 },
  { pos: [-5.5, 0.7, -2.0], color: '#c0392b', rot: Math.PI / 2 },
]

const KIOSK: {
  pos: [number, number, number]
  size: [number, number, number]
} = { pos: [4.5, 1.25, -4.0], size: [1.8, 2.5, 1.8] }

const STREETLAMP_POS: [number, number, number] = [-4.8, 2.0, 4.2]

// ─── Outer ring (7–12m): buildings + walls ──────────────────────────────────
const OUTER_BUILDINGS: Array<{
  pos: [number, number, number]
  size: [number, number, number]
  color: string
}> = [
  { pos: [-8.0, 1.5, -7.5], size: [4, 3, 3], color: '#8b8f9a' },
  { pos: [8.5, 2.0, -7.5], size: [3, 4, 3], color: '#a0714f' },
  { pos: [-8.5, 1.0, 8.0], size: [3, 2, 4], color: '#6b7a8f' },
]

// ─── Far band (12–20m): taller buildings at scene edge for ML-A-60 ──────────
const FAR_BUILDINGS: Array<{
  pos: [number, number, number]
  size: [number, number, number]
  color: string
}> = [
  { pos: [0, 2.0, -9.2], size: [5, 4, 1.2], color: '#7a8a7a' },
  { pos: [9.2, 1.75, 7.5], size: [1.2, 3.5, 4], color: '#b07a5c' },
]

export default function Intersection() {
  return (
    <group>
      {/* Ambient + directional light for minimal shading */}
      <ambientLight intensity={0.45} />
      <directionalLight position={[10, 20, 10]} intensity={0.9} />

      {/* Ground plane — compact 20×20 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#3a3d42" />
      </mesh>

      {/* 1m grid overlay — matches innermost ring spacing for spatial ref. */}
      <gridHelper args={[20, 20, '#666', '#3a3f4a']} position={[0, 0.01, 0]} />

      {/* Dynamic agents — constrained to the 20×20 footprint in Npcs.tsx. */}
      <Npcs />

      {/* Inner ring: traffic cones (short cylinders, 0.6m tall) */}
      {INNER_CONES.map((c, i) => (
        <mesh key={`cone-${i}`} position={c.pos}>
          <coneGeometry args={[0.22, 0.6, 12]} />
          <meshStandardMaterial color="#f97316" />
        </mesh>
      ))}

      {/* Inner ring: signposts (thin pole + square sign) */}
      {INNER_SIGN.map((s, i) => (
        <group key={`sign-${i}`}>
          <mesh position={s.pos}>
            <cylinderGeometry args={[0.04, 0.04, 1.6, 8]} />
            <meshStandardMaterial color="#9ca3af" />
          </mesh>
          <mesh position={[s.pos[0], s.pos[1] + 0.7, s.pos[2]]}>
            <boxGeometry args={[0.4, 0.4, 0.05]} />
            <meshStandardMaterial color="#facc15" />
          </mesh>
        </group>
      ))}

      {/* Fire hydrant: stubby cylinder + bulb cap */}
      <mesh position={HYDRANT_POS}>
        <cylinderGeometry args={[0.18, 0.22, 0.9, 10]} />
        <meshStandardMaterial color="#dc2626" />
      </mesh>
      <mesh position={[HYDRANT_POS[0], HYDRANT_POS[1] + 0.55, HYDRANT_POS[2]]}>
        <sphereGeometry args={[0.17, 10, 8]} />
        <meshStandardMaterial color="#b91c1c" />
      </mesh>

      {/* Low bench */}
      <mesh position={BENCH_POS}>
        <boxGeometry args={[1.6, 0.08, 0.4]} />
        <meshStandardMaterial color="#78350f" />
      </mesh>
      <mesh position={[BENCH_POS[0] - 0.7, BENCH_POS[1] - 0.2, BENCH_POS[2]]}>
        <boxGeometry args={[0.08, 0.4, 0.3]} />
        <meshStandardMaterial color="#525252" />
      </mesh>
      <mesh position={[BENCH_POS[0] + 0.7, BENCH_POS[1] - 0.2, BENCH_POS[2]]}>
        <boxGeometry args={[0.08, 0.4, 0.3]} />
        <meshStandardMaterial color="#525252" />
      </mesh>

      {/* Bike rack posts (3 inverted-U silhouettes simplified to posts) */}
      {BIKE_RACK_POSTS.map((p, i) => (
        <mesh key={`bike-${i}`} position={p.pos}>
          <boxGeometry args={[0.05, 1.0, 0.3]} />
          <meshStandardMaterial color="#374151" />
        </mesh>
      ))}

      {/* Mid ring: static cars (not the animated NPCs — parked) */}
      {MID_STATIC_CARS.map((c, i) => (
        <group key={`mcar-${i}`} position={c.pos} rotation={[0, c.rot, 0]}>
          <mesh>
            <boxGeometry args={[2.0, 1.4, 4.5]} />
            <meshStandardMaterial color={c.color} />
          </mesh>
          <mesh position={[0, 0.75, -0.2]}>
            <boxGeometry args={[1.7, 0.75, 2.2]} />
            <meshStandardMaterial color="#1f2937" />
          </mesh>
        </group>
      ))}

      {/* Kiosk booth */}
      <mesh position={KIOSK.pos}>
        <boxGeometry args={KIOSK.size} />
        <meshStandardMaterial color="#0ea5e9" />
      </mesh>

      {/* Streetlamp (4m tall pole + lamp head) */}
      <mesh position={STREETLAMP_POS}>
        <cylinderGeometry args={[0.08, 0.1, 4.0, 10]} />
        <meshStandardMaterial color="#6b7280" />
      </mesh>
      <mesh
        position={[STREETLAMP_POS[0], STREETLAMP_POS[1] + 2.1, STREETLAMP_POS[2]]}
      >
        <sphereGeometry args={[0.22, 10, 8]} />
        <meshStandardMaterial
          color="#fef3c7"
          emissive="#fde68a"
          emissiveIntensity={0.6}
        />
      </mesh>

      {/* Outer ring buildings (7–12m range) */}
      {OUTER_BUILDINGS.map((b, i) => (
        <mesh key={`ob-${i}`} position={b.pos}>
          <boxGeometry args={b.size} />
          <meshStandardMaterial color={b.color} />
        </mesh>
      ))}

      {/* Far band buildings (12–20m — scene edge) */}
      {FAR_BUILDINGS.map((b, i) => (
        <mesh key={`fb-${i}`} position={b.pos}>
          <boxGeometry args={b.size} />
          <meshStandardMaterial color={b.color} />
        </mesh>
      ))}
    </group>
  )
}
