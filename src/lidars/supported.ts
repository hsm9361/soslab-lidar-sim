/**
 * MVP-supported lidar ids (§3.1 / plan §3.5).
 *
 * Every entry here MUST exist in `specs.json` with `supported: true`.
 * Any spec marked `supported: false` is shown in the dropdown as
 * `(준비중)` and is not dispatched to a sampler.
 *
 * The four models span the extremes of FoV (narrow/wide), range
 * (short/long), resolution (coarse/fine), and 2D/3D dispatch —
 * giving users the clearest "이 라이다는 이렇게 다르다" contrast.
 */
export const SUPPORTED_IDS = [
  'ML-A-60', // narrow FoV · long range · 3D
  'ML-U-190', // ultra-wide hemispherical · 3D → CubemapSampler
  'SL-U-Fine', // 0.05° ultra-high resolution · 3D
  'GL-5', // 2D 270° ring · RingSampler
] as const

/** Union of the four MVP lidar ids. */
export type SupportedLidarId = (typeof SUPPORTED_IDS)[number]

/** Runtime guard: narrows an arbitrary id to a {@link SupportedLidarId}. */
export function isSupportedLidarId(id: string): id is SupportedLidarId {
  return (SUPPORTED_IDS as readonly string[]).includes(id)
}
