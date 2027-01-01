/** How near someone gets to the edge of the screen, as a part of it. In the middle would be 0.5 */
export const NEAREST = 0.36

/**
 * Where the view of a map starts, along one side of it, to follow someone at a point. It stops at the
 * map's edge until they've walked on towards the edge of the screen. Then it goes past the map, rather
 * than leave them behind the panels in the corners.
 */
export function follow(at: number, seen: number, long: number): number {
  const inside = Math.max(0, Math.min(long - seen, at - seen / 2))
  const near = seen * NEAREST
  return Math.max(at - seen + near, Math.min(at - near, inside))
}
