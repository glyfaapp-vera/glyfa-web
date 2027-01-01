// things travelling along a road in an illustration. positions are in the illustration's own px,
// and a ride is plain transform keyframes, so the browser can run it off the main thread

export type Point = readonly [x: number, y: number];

export interface Road {
  points: readonly Point[];
  /** distance along the road at each point */
  distances: readonly number[];
  length: number;
}

export function makeRoad(points: readonly Point[]): Road {
  const distances: number[] = [0];
  for (let index = 1; index < points.length; index += 1) {
    const [x0, y0] = points[index - 1]!;
    const [x1, y1] = points[index]!;
    distances.push(distances[index - 1]! + Math.hypot(x1 - x0, y1 - y0));
  }
  return { points, distances, length: distances[distances.length - 1] ?? 0 };
}

/** how far along the road it passes this x. roads only ever run left to right */
export function distanceAtX(road: Road, x: number): number {
  const index = road.points.findIndex((point) => point[0] >= x);
  if (index < 0) return road.length;
  if (index === 0) return 0;
  const [x0] = road.points[index - 1]!;
  const [x1] = road.points[index]!;
  const from = road.distances[index - 1]!;
  return from + ((x - x0) / (x1 - x0)) * (road.distances[index]! - from);
}

export const placeAt = ([x, y]: Point, [anchorX, anchorY]: Point) => `translate3d(${(x - anchorX).toFixed(2)}px, ${(y - anchorY).toFixed(2)}px, 0)`;

/** the whole road once, at a steady speed. `anchor` is the spot on the thing that touches the road */
export function rideKeyframes(road: Road, anchor: Point): Keyframe[] {
  return road.points.map((point, index) => ({ offset: road.distances[index]! / road.length, transform: placeAt(point, anchor) }));
}

/** where the road turns from downhill to uphill or back, as distances along it */
export function turns(road: Road): { at: number; uphill: boolean }[] {
  const found: { at: number; uphill: boolean }[] = [];
  let uphill: boolean | null = null;
  for (let index = 1; index < road.points.length; index += 1) {
    const rise = road.points[index - 1]![1] - road.points[index]![1];
    if (rise === 0) continue;
    const now = rise > 0;
    if (uphill !== null && now !== uphill) found.push({ at: road.distances[index - 1]!, uphill: now });
    uphill = now;
  }
  return found;
}

/**
 * opacity of the front and rear views over the same ride: front going down the road, rear going up.
 * the new view is fully in before the old one goes, so nothing shows through at the turn
 */
export function viewKeyframes(road: Road, blend: number): { front: Keyframe[]; rear: Keyframe[] } {
  const front: Keyframe[] = [{ offset: 0, opacity: 1 }];
  const rear: Keyframe[] = [{ offset: 0, opacity: 0 }];
  for (const { at, uphill } of turns(road)) {
    const [coming, going] = uphill ? [rear, front] : [front, rear];
    const offset = (distance: number) => Math.min(1, Math.max(0, distance / road.length));
    coming.push({ offset: offset(at - blend), opacity: 0 }, { offset: offset(at), opacity: 1 });
    going.push({ offset: offset(at), opacity: 1 }, { offset: offset(at + blend), opacity: 0 });
  }
  for (const frames of [front, rear]) frames.push({ offset: 1, opacity: frames[frames.length - 1]!.opacity ?? 1 });
  return { front, rear };
}
