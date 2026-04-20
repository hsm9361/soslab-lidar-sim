/**
 * Per-LiDAR point cloud colors.
 *
 * Each supported LiDAR gets a distinct hue so users can visually tell
 * models apart when switching via the dropdown.
 *
 * Keys must match `SUPPORTED_IDS` in `./supported.ts`. The DEFAULT_LIDAR_COLOR
 * is used as a fallback if an unknown id is requested (keeps runtime safe
 * against a future spec that's not yet in the color map).
 */
export const LIDAR_COLORS: Record<string, string> = {
  'ML-A-60': '#00ff88', // green (unchanged from MVP baseline)
  'ML-U-190': '#ffaa00', // orange (wide-angle hemispherical)
  'SL-U-Fine': '#00aaff', // cyan (high-density)
  'GL-5': '#ff44ff', // magenta (2D ring)
}

export const DEFAULT_LIDAR_COLOR = '#00ff88'

export function colorForLidar(id: string): string {
  return LIDAR_COLORS[id] ?? DEFAULT_LIDAR_COLOR
}
