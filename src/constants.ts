/**
 * Global tunables for the SOSLAB LiDAR web simulator.
 *
 * Source of truth referenced by: §2 (module layout), §5.2 (depth sampler),
 * §5.6 (point-cloud sizing), §6 (controls) of the implementation plan.
 */

// ─── Viewer / controls ───────────────────────────────────────────────────────

/**
 * Eye-height clamp (meters). The viewer's camera — and therefore the lidar
 * origin (Gap9) — is pinned at this Y value after every frame.
 */
export const EYE_HEIGHT = 1.2

/** Walking-pace movement speed in m/s; diagonal movement is normalized. */
export const MOVE_SPEED = 1.2

// ─── Point-cloud sizing ──────────────────────────────────────────────────────

/**
 * Hard upper bound on GPU point-cloud vertex count. SL-U-Fine's native grid
 * (~1.2M) is capped to this; ML-A-60 / ML-U-190 / GL-5 fit natively.
 *
 * Doubles as the size of the dummy BufferGeometry that backs
 * PointCloudPoints so `gl_VertexID` iterates across the full capacity
 * (three.js N1 fix).
 */
export const MAX_POINTS_CAP = 150_000

/**
 * Base screen-space size factor for the point-cloud vertex shader.
 * Multiplied by `densityScale = sqrt(POINT_REF_COUNT / activePointCount)` to
 * keep SL-U-Fine visibly dense and ML-A-60 visibly sparse (CRITICAL-2).
 */
export const POINT_BASE_SIZE = 0.04

/**
 * Reference point count (ML-A-60 baseline) for density-adaptive sizing.
 * At this count `densityScale === 1.0`.
 */
export const POINT_REF_COUNT = 10_000

// ─── Depth sampler ───────────────────────────────────────────────────────────

/**
 * Maximum width/height (in pixels) for any single probe WebGLRenderTarget.
 * Keeps each face of the cubemap sampler ≤ 256×256 and protects the total
 * grid size against runaway FoV / angular-resolution combinations. The cap
 * on total point count is still enforced via `MAX_POINTS_CAP`.
 */
export const MAX_GRID_DIM = 1024

// ─── Perf probe ──────────────────────────────────────────────────────────────

/**
 * Sliding-window length for `window.__perfProbe` frame-time samples.
 * 120 frames ≈ 2 seconds at 60 fps (MAJOR-4).
 */
export const PERF_SAMPLE_COUNT = 120

// ─── LocalStorage keys ───────────────────────────────────────────────────────

/** Prefix for all persistent user-preference keys (last lidar / scene). */
export const STORAGE_PREFIX = 'soslab-sim:'
