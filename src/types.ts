/**
 * Shared domain types for the SOSLAB LiDAR web simulator.
 *
 * Mirrors §3 (data layer) and §2 (module layout) of the implementation plan.
 */

import type { ComponentType } from 'react'

// ─── Lidar spec ──────────────────────────────────────────────────────────────

/**
 * Dimensionality of a lidar: `"3d"` → DepthSampler or CubemapSampler;
 * `"2d"` → RingSampler. Sentinel: 2D entries carry `fovV_deg=0` and
 * `angResV_deg=0` in the specs JSON.
 */
export type LidarKind = '3d' | '2d'

/** Product series grouping used for optgroups in the selector UI. */
export type LidarSeries =
  | 'ML-X'
  | 'ML-XL'
  | 'ML-XC'
  | 'ML-XR'
  | 'SL-U'
  | 'ML-A'
  | 'ML-U'
  | 'GL'

/**
 * Full spec row loaded from `src/lidars/specs.json`. Single source of truth
 * for every field shown in the SpecPanel and every driver used by the
 * simulation samplers.
 */
export interface LidarSpec {
  /** Stable id (e.g. `ML-A-60`). Matches JSON key and SUPPORTED_IDS entry. */
  id: string
  /** Human-readable label for dropdowns (e.g. `ML-A (60)`). */
  displayName: string
  /** Product series for optgroup grouping. */
  series: LidarSeries
  /** 2D vs 3D dispatch key for the sampler. */
  kind: LidarKind
  /** Horizontal field of view in degrees. */
  fovH_deg: number
  /** Vertical field of view in degrees; `0` for 2D models. */
  fovV_deg: number
  /** Maximum detection range in meters. Points beyond this are discarded. */
  rangeMax_m: number
  /** Horizontal angular resolution in degrees/sample. */
  angResH_deg: number
  /** Vertical angular resolution in degrees/sample; `0` for 2D models. */
  angResV_deg: number
  /** Nominal frame rate in Hz. Drives the simulation fps accumulator. */
  fps: number
  /** Optional peak frame rate; some SKUs support a boosted mode. */
  fpsMax?: number
  /** Nominal distance error in millimeters. */
  distanceErr_mm: number
  /** Short positioning blurb shown in the spec panel (Korean). */
  positioning: string
  /** Whether the MVP implements simulation for this model. */
  supported: boolean
}

// ─── Point-cloud sampler dispatch ────────────────────────────────────────────

/**
 * Runtime sampler flavor chosen for a given lidar. Selected by
 * {@link LidarSpec.kind} plus FoV thresholds — see §5.1 decision tree.
 */
export type PointSamplerKind = 'depth' | 'cubemap' | 'ring'

// ─── Scene registry ──────────────────────────────────────────────────────────

/** World-space spawn pose `[x, y, z]`; y is overridden by EYE_HEIGHT. */
export type SpawnPoint = readonly [number, number, number]

/**
 * React Three Fiber scene component. Each scene renders its own procedural
 * geometry and exposes its BVH-ready meshes via refs inside the tree.
 *
 * Scenes must be pure R3F children (no DOM), so the concrete prop type is
 * `{}` — no required props today. Kept open for future per-scene overrides.
 */
export type SceneComponent = ComponentType<Record<string, never>>

/**
 * Registry entry used by `src/scenes/index.ts` and `SceneSelector`.
 *
 * Structurally this matches the legacy `SceneDef` name mentioned in the plan;
 * we export both aliases to avoid rename churn across batches.
 */
export interface SceneDefinition {
  /** Stable id (e.g. `intersection`) — keys localStorage and URL params. */
  id: string
  /** Human-readable label for the scene dropdown. */
  displayName: string
  /** R3F component that mounts the procedural geometry. */
  component: SceneComponent
  /** Initial viewer spawn `[x, y, z]`; y clamped to EYE_HEIGHT. */
  spawnPoint: SpawnPoint
}

/** Back-compat alias. Plan uses both `SceneDef` and `SceneDefinition`. */
export type SceneDef = SceneDefinition

// ─── Top-level viewer state ──────────────────────────────────────────────────

/**
 * Persisted + in-memory selection state exposed by `App.tsx`.
 * Persisted fields (`lidarId`, `sceneId`) are keyed with STORAGE_PREFIX.
 */
export interface ViewerState {
  /** Currently selected lidar id (always a `SUPPORTED_IDS` entry in MVP). */
  lidarId: string
  /** Currently selected scene id (`SceneDefinition.id`). */
  sceneId: string
}

// ─── Perf probe (window.__perfProbe) ─────────────────────────────────────────

/**
 * Rolling perf stats exposed globally for Playwright / manual inspection.
 * Populated by `src/perfProbe.ts`; read by Task 12c and the leva panel.
 */
export interface PerfProbeSnapshot {
  /** 95th-percentile frame time (ms) over the last PERF_SAMPLE_COUNT frames. */
  p95FrameTimeMs: number
  /** Minimum observed fps in the window. */
  minFps: number
  /** Average fps in the window. */
  avgFps: number
}

declare global {
  interface Window {
    __perfProbe?: PerfProbeSnapshot
  }
}
