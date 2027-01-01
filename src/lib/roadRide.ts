// things travelling along a road in an illustration. positions are in the illustration's own px.
// everything comes out as keyframes, so the browser plays it and one clock keeps it in step

export type Point = readonly [x: number, y: number];

export interface Road {
  points: readonly Point[];
  /** distance along the road at each point */
  distances: readonly number[];
  length: number;
}

/** one trip along the whole road: where it is at which moment */
export interface Ride {
  /** ms */
  duration: number;
  /** in order, with every bend of the road in it */
  moments: readonly { at: number; distance: number }[];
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

export function pointAt(road: Road, distance: number): Point {
  const index = Math.max(1, road.distances.findIndex((passed) => passed >= distance));
  const [x0, y0] = road.points[index - 1]!;
  const [x1, y1] = road.points[index]!;
  const from = road.distances[index - 1]!;
  const share = (distance - from) / (road.distances[index]! - from);
  return [x0 + (x1 - x0) * share, y0 + (y1 - y0) * share];
}

export const placeAt = ([x, y]: Point, [anchorX, anchorY]: Point) => `translate3d(${(x - anchorX).toFixed(2)}px, ${(y - anchorY).toFixed(2)}px, 0)`;

/** the same speed all the way, in px a second */
export const steadyRide = (road: Road, speed: number): Ride => ({
  duration: (road.length / speed) * 1000,
  moments: road.distances.map((distance) => ({ at: (distance / speed) * 1000, distance })),
});

/** slows down, waits at one place, and sets off again. the speed is worked out to fit the duration */
export function stoppingRide(road: Road, { stop, brake, hold, duration }: { stop: number; brake: number; hold: number; duration: number }): Ride {
  // braking and setting off each take twice as long as the same stretch at full speed
  const speed = (road.length + 2 * brake) / (duration - hold);
  const slowFrom = stop - brake;
  const arrive = (slowFrom + 2 * brake) / speed;
  const leave = arrive + hold;
  const reaches = (distance: number) => {
    if (distance <= slowFrom) return distance / speed;
    if (distance <= stop) return slowFrom / speed + ((2 * brake) / speed) * (1 - Math.sqrt(1 - (distance - slowFrom) / brake));
    if (distance <= stop + brake) return leave + ((2 * brake) / speed) * Math.sqrt((distance - stop) / brake);
    return leave + (distance - stop + brake) / speed;
  };
  const steps = Array.from({ length: 13 }, (_, step) => (step / 12) ** 2 * brake);
  const places = new Set([...road.distances, ...steps.map((step) => stop - step), ...steps.map((step) => stop + step)]);
  const moments = [...places].sort((a, b) => a - b).map((distance) => ({ at: reaches(distance), distance }));
  moments.splice(moments.findIndex((moment) => moment.distance === stop) + 1, 0, { at: leave, distance: stop });
  return { duration, moments };
}

/** when it gets to this distance */
export function timeAt(ride: Ride, distance: number): number {
  const index = ride.moments.findIndex((moment) => moment.distance >= distance);
  if (index < 0) return ride.duration;
  if (index === 0) return 0;
  const before = ride.moments[index - 1]!;
  const after = ride.moments[index]!;
  return before.at + ((distance - before.distance) / (after.distance - before.distance)) * (after.at - before.at);
}

const offsetIn = (ride: Ride, at: number) => Math.min(1, Math.max(0, at / ride.duration));

/** `anchor` is the spot on the thing that touches the road */
export const rideKeyframes = (road: Road, ride: Ride, anchor: Point): Keyframe[] =>
  ride.moments.map(({ at, distance }) => ({ offset: offsetIn(ride, at), transform: placeAt(pointAt(road, distance), anchor) }));

/** a wheel rolling the same distance, backwards when it's drawn mirrored */
export const wheelKeyframes = (ride: Ride, radius: number, mirrored = false): Keyframe[] =>
  ride.moments.map(({ at, distance }) => ({
    offset: offsetIn(ride, at),
    transform: `rotate(${(((mirrored ? -1 : 1) * distance * 180) / (Math.PI * radius)).toFixed(1)}deg)`,
  }));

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
export function viewKeyframes(road: Road, ride: Ride, blend: number): { front: Keyframe[]; rear: Keyframe[] } {
  const front: Keyframe[] = [{ offset: 0, opacity: 1 }];
  const rear: Keyframe[] = [{ offset: 0, opacity: 0 }];
  for (const { at, uphill } of turns(road)) {
    const [coming, going] = uphill ? [rear, front] : [front, rear];
    const offset = (distance: number) => offsetIn(ride, timeAt(ride, distance));
    coming.push({ offset: offset(at - blend), opacity: 0 }, { offset: offset(at), opacity: 1 });
    going.push({ offset: offset(at), opacity: 1 }, { offset: offset(at + blend), opacity: 0 });
  }
  for (const frames of [front, rear]) frames.push({ offset: 1, opacity: frames[frames.length - 1]!.opacity ?? 1 });
  return { front, rear };
}

/**
 * a short movement played at several moments of a longer loop, resting in between. `frames` are in
 * ms from each start; it rests before the first and after the last. one that would run over the
 * end of the loop is played just before it, and one that would overlap the last is left out
 */
export function burstKeyframes(starts: readonly number[], duration: number, rest: Keyframe, frames: readonly (Keyframe & { at: number })[]): Keyframe[] {
  const length = (frames[frames.length - 1]?.at ?? 0) + 120;
  const result: Keyframe[] = [{ ...rest, offset: 0 }];
  let free = 0;
  for (const start of starts.map((time) => Math.min(Math.max(time, 1), duration - length - 1)).sort((a, b) => a - b)) {
    if (start < free) continue;
    result.push({ ...rest, offset: start / duration });
    for (const { at, ...frame } of frames) result.push({ ...frame, offset: (start + at) / duration });
    result.push({ ...rest, offset: (start + length) / duration });
    free = start + length;
  }
  result.push({ ...rest, offset: 1 });
  return result;
}
