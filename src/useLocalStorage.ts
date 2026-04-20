/**
 * useLocalStorage — minimal typed state hook backed by localStorage.
 *
 * Usage: `const [lidarId, setLidarId] = useLocalStorage('lidarId', 'ML-A-60')`
 * Keys are auto-prefixed with `STORAGE_PREFIX` from constants.ts.
 */

import { useCallback, useEffect, useState } from 'react'
import { STORAGE_PREFIX } from './constants'

function readKey<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key)
    if (raw === null) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function useLocalStorage<T>(
  key: string,
  defaultValue: T,
): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => readKey(key, defaultValue))

  // Cross-tab sync (nice-to-have; cheap).
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_PREFIX + key) return
      if (e.newValue === null) {
        setValue(defaultValue)
        return
      }
      try {
        setValue(JSON.parse(e.newValue) as T)
      } catch {
        /* ignore malformed remote write */
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [key, defaultValue])

  const set = useCallback(
    (next: T) => {
      setValue(next)
      try {
        window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(next))
      } catch {
        /* quota / private mode — non-fatal */
      }
    },
    [key],
  )

  return [value, set]
}
