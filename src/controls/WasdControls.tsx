/**
 * WASD + mouse-look controls using drei's PointerLockControls.
 *
 * - Click canvas to lock pointer
 * - WASD moves on XZ plane at MOVE_SPEED m/s
 * - Eye height clamped to EYE_HEIGHT every frame
 */

import { useRef, useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { PointerLockControls } from '@react-three/drei'
import type { PointerLockControls as PLC } from 'three-stdlib'
import { Vector3 } from 'three'
import { EYE_HEIGHT, MOVE_SPEED } from '../constants'

type KeyState = {
  forward: boolean
  back: boolean
  left: boolean
  right: boolean
}

export default function WasdControls() {
  const controlsRef = useRef<PLC>(null)
  const keys = useRef<KeyState>({
    forward: false,
    back: false,
    left: false,
    right: false,
  })
  const { camera } = useThree()

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          keys.current.forward = true
          break
        case 'KeyS':
        case 'ArrowDown':
          keys.current.back = true
          break
        case 'KeyA':
        case 'ArrowLeft':
          keys.current.left = true
          break
        case 'KeyD':
        case 'ArrowRight':
          keys.current.right = true
          break
      }
    }
    const up = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          keys.current.forward = false
          break
        case 'KeyS':
        case 'ArrowDown':
          keys.current.back = false
          break
        case 'KeyA':
        case 'ArrowLeft':
          keys.current.left = false
          break
        case 'KeyD':
        case 'ArrowRight':
          keys.current.right = false
          break
      }
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  // Reusable vectors to avoid per-frame allocation.
  const forward = useRef(new Vector3())
  const right = useRef(new Vector3())
  const move = useRef(new Vector3())

  useFrame((_, delta) => {
    const k = keys.current
    const dt = Math.min(delta, 0.1) // clamp big frame hitches

    // Forward = camera-facing projected on XZ plane.
    camera.getWorldDirection(forward.current)
    forward.current.y = 0
    if (forward.current.lengthSq() > 0) forward.current.normalize()

    // Right = forward × up.
    right.current.set(forward.current.z, 0, -forward.current.x)

    move.current.set(0, 0, 0)
    if (k.forward) move.current.add(forward.current)
    if (k.back) move.current.sub(forward.current)
    if (k.right) move.current.add(right.current)
    if (k.left) move.current.sub(right.current)

    if (move.current.lengthSq() > 0) {
      move.current.normalize().multiplyScalar(MOVE_SPEED * dt)
      camera.position.x += move.current.x
      camera.position.z += move.current.z
    }

    camera.position.y = EYE_HEIGHT
  })

  return <PointerLockControls ref={controlsRef} />
}
