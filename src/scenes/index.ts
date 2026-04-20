/**
 * Scene registry — all procedural scenes available in the simulator.
 *
 * Import this file to get the full SCENES array and the getSceneById helper.
 * SceneDefinition is re-exported from types for convenience.
 */

import type { SceneDefinition } from '../types'

import Intersection, { spawnPoint as intersectionSpawn } from './Intersection'
import Parking, { spawnPoint as parkingSpawn } from './Parking'
import Office, { spawnPoint as officeSpawn } from './Office'
import Warehouse, { spawnPoint as warehouseSpawn } from './Warehouse'

export type { SceneDefinition }

export const SCENES: SceneDefinition[] = [
  {
    id: 'intersection',
    displayName: '도심 교차로',
    component: Intersection,
    spawnPoint: intersectionSpawn,
  },
  {
    id: 'parking',
    displayName: '주차장',
    component: Parking,
    spawnPoint: parkingSpawn,
  },
  {
    id: 'office',
    displayName: '실내 사무실',
    component: Office,
    spawnPoint: officeSpawn,
  },
  {
    id: 'warehouse',
    displayName: '창고',
    component: Warehouse,
    spawnPoint: warehouseSpawn,
  },
]

export { Intersection, Parking, Office, Warehouse }

export function getSceneById(id: string): SceneDefinition | undefined {
  return SCENES.find((s) => s.id === id)
}
