/**
 * Npcs — animated pedestrians + cars for the Intersection scene.
 *
 * Purely visual agents animated via useFrame. No physics, no collision.
 * Each pedestrian walks a rectangular patrol loop; each car drives back
 * and forth between two waypoints.
 *
 * Paths are hardcoded so lidar samples stay deterministic per-frame (the
 * pedestrians and cars DO move, so frame-to-frame lidar output will reflect
 * them — this is intentional: the user asked for something dynamic passing
 * through the sensor's FoV).
 */

import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group } from 'three'

// ─── Pedestrian paths (rectangular patrol loops around the intersection) ────

type Waypoints = Array<[number, number]>

interface Pedestrian {
  path: Waypoints
  speed_mps: number // meters per second along the path
  color: string
  phase: number // 0..1 offset so they don't all start at the same corner
}

const PEDESTRIANS: Pedestrian[] = [
  {
    // Tight 3m loop around spawn — close-range detail for GL-5, still covers
    // the near band after the old 4m offset loop was dropped for perf.
    path: [
      [-3, -3],
      [3, -3],
      [3, 3],
      [-3, 3],
    ],
    speed_mps: 1.2,
    color: '#fcd5b5',
    phase: 0,
  },
  {
    // Outer ~5m rectangle — covers the mid/far band in place of the dropped
    // east-west strip + inner offset loop.
    path: [
      [5, 5],
      [-5, 5],
      [-5, -5],
      [5, -5],
    ],
    speed_mps: 1.0,
    color: '#fde68a',
    phase: 0.4,
  },
]

// ─── Car paths (back-and-forth along straight roads) ────────────────────────

interface Car {
  a: [number, number]
  b: [number, number]
  speed_mps: number
  color: string
  phase: number
}

const CARS: Car[] = [
  {
    // Single diagonal ping-pong that crosses both the east-west band and the
    // north-south corridor so one car still gives intersection-scale coverage
    // after the second car was dropped for perf.
    a: [-8, -6],
    b: [6, 9],
    speed_mps: 2.4,
    color: '#3b82f6',
    phase: 0,
  },
]

// Pedestrian body: capsule (0.5 diameter × 1.7m tall). Three.js capsule is
// centered on origin, so pivot it so the feet are at y=0.
const PED_RADIUS = 0.25
const PED_HEIGHT = 1.7
const PED_CENTER_Y = PED_HEIGHT / 2

// Car body: low box. Pivot at its center, sit on the ground at y = height/2.
const CAR_LEN = 4.5
const CAR_H = 1.5
const CAR_W = 2.0

// ─── Path helpers ──────────────────────────────────────────────────────────

function pathLength(path: Waypoints): number {
  let total = 0
  for (let i = 0; i < path.length; i++) {
    const a = path[i]!
    const b = path[(i + 1) % path.length]!
    total += Math.hypot(b[0] - a[0], b[1] - a[1])
  }
  return total
}

/**
 * Sample a looping polyline at parameter `t ∈ [0, 1)`. Returns both the
 * position (XZ) and the tangent direction so we can face the pedestrian
 * along its travel direction.
 */
function sampleLoop(
  path: Waypoints,
  t: number,
): { x: number; z: number; heading: number } {
  const total = pathLength(path)
  let d = (((t % 1) + 1) % 1) * total
  for (let i = 0; i < path.length; i++) {
    const a = path[i]!
    const b = path[(i + 1) % path.length]!
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (d <= segLen) {
      const u = segLen > 0 ? d / segLen : 0
      const x = a[0] + (b[0] - a[0]) * u
      const z = a[1] + (b[1] - a[1]) * u
      const heading = Math.atan2(b[0] - a[0], b[1] - a[1])
      return { x, z, heading }
    }
    d -= segLen
  }
  // Fallback (unreachable for non-empty path)
  return { x: path[0]![0], z: path[0]![1], heading: 0 }
}

/**
 * Ping-pong between `a` and `b`. t ∈ [0,1): first half goes a→b, second
 * half goes b→a. Heading flips accordingly.
 */
function samplePingPong(
  a: [number, number],
  b: [number, number],
  t: number,
): { x: number; z: number; heading: number } {
  const tt = ((t % 1) + 1) % 1
  const forward = tt < 0.5
  const u = forward ? tt * 2 : (1 - tt) * 2
  const x = a[0] + (b[0] - a[0]) * u
  const z = a[1] + (b[1] - a[1]) * u
  const dx = forward ? b[0] - a[0] : a[0] - b[0]
  const dz = forward ? b[1] - a[1] : a[1] - b[1]
  const heading = Math.atan2(dx, dz)
  return { x, z, heading }
}

// ─── Component ─────────────────────────────────────────────────────────────

export default function Npcs() {
  const pedRefs = useRef<Array<Group | null>>([])
  const carRefs = useRef<Array<Group | null>>([])
  const elapsedRef = useRef(0)

  useFrame((_, delta) => {
    elapsedRef.current += delta
    const t = elapsedRef.current

    for (let i = 0; i < PEDESTRIANS.length; i++) {
      const p = PEDESTRIANS[i]!
      const g = pedRefs.current[i]
      if (!g) continue
      const loopLen = pathLength(p.path)
      const u = (t * p.speed_mps) / loopLen + p.phase
      const s = sampleLoop(p.path, u)
      g.position.set(s.x, PED_CENTER_Y, s.z)
      g.rotation.y = s.heading
    }

    for (let i = 0; i < CARS.length; i++) {
      const c = CARS[i]!
      const g = carRefs.current[i]
      if (!g) continue
      const segLen = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1])
      const loopLen = segLen * 2 // there and back
      const u = (t * c.speed_mps) / loopLen + c.phase
      const s = samplePingPong(c.a, c.b, u)
      g.position.set(s.x, CAR_H / 2, s.z)
      g.rotation.y = s.heading
    }
  })

  return (
    <group>
      {/* Pedestrians */}
      {PEDESTRIANS.map((p, i) => (
        <group
          key={`ped-${i}`}
          ref={(el) => {
            pedRefs.current[i] = el
          }}
        >
          {/* Body: capsule works as drei/three primitive; three.js 0.168
              supports <capsuleGeometry>. Falls back gracefully if not. */}
          <mesh castShadow>
            <capsuleGeometry
              args={[PED_RADIUS, PED_HEIGHT - PED_RADIUS * 2, 4, 12]}
            />
            <meshStandardMaterial color={p.color} />
          </mesh>
          {/* Small head sphere, darker, to hint at orientation. */}
          <mesh position={[0, PED_HEIGHT / 2 - 0.1, 0]}>
            <sphereGeometry args={[0.18, 12, 8]} />
            <meshStandardMaterial color="#2b2b2b" />
          </mesh>
        </group>
      ))}

      {/* Cars */}
      {CARS.map((c, i) => (
        <group
          key={`car-${i}`}
          ref={(el) => {
            carRefs.current[i] = el
          }}
        >
          {/* Body */}
          <mesh>
            <boxGeometry args={[CAR_W, CAR_H, CAR_LEN]} />
            <meshStandardMaterial color={c.color} />
          </mesh>
          {/* Cabin (slightly smaller, on top) */}
          <mesh position={[0, CAR_H * 0.5, -0.2]}>
            <boxGeometry args={[CAR_W * 0.85, CAR_H * 0.55, CAR_LEN * 0.5]} />
            <meshStandardMaterial color="#1f2937" />
          </mesh>
        </group>
      ))}
    </group>
  )
}
