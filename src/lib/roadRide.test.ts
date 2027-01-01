import { describe, expect, it } from 'vitest';
import { burstKeyframes, distanceAtX, makeRoad, pointAt, rideKeyframes, steadyRide, stoppingRide, timeAt, turns, viewKeyframes, wheelKeyframes } from './roadRide';

// down, up, down: 3-4-5 triangles
const road = makeRoad([[0, 0], [40, 30], [80, 0], [120, 30]]);
const inOrder = (frames: Keyframe[]) => frames.every((frame, index) => index === 0 || (frame.offset as number) >= (frames[index - 1]!.offset as number));

describe('roadRide', () => {
  it('measures the road', () => {
    expect(road.length).toBe(150);
    expect(distanceAtX(road, 60)).toBe(75);
    expect(distanceAtX(road, -5)).toBe(0);
    expect(distanceAtX(road, 500)).toBe(150);
    expect(pointAt(road, 75)).toEqual([60, 15]);
    expect(pointAt(road, 0)).toEqual([0, 0]);
    expect(pointAt(road, 150)).toEqual([120, 30]);
  });

  it('keeps a steady speed and puts the anchor on the road', () => {
    const frames = rideKeyframes(road, steadyRide(road, 50), [10, 20]);
    expect(frames.map((frame) => frame.offset)).toEqual([0, 1 / 3, 2 / 3, 1]);
    expect(frames[1]!.transform).toBe('translate3d(30.00px, 10.00px, 0)');
  });

  it('brakes, waits and sets off again within the time given', () => {
    const ride = stoppingRide(road, { stop: 75, brake: 20, hold: 1000, duration: 5000 });
    expect(ride.moments[0]).toEqual({ at: 0, distance: 0 });
    expect(ride.moments.at(-1)!.at).toBeCloseTo(5000);
    expect(ride.moments.at(-1)!.distance).toBe(150);
    const waiting = ride.moments.filter((moment) => moment.distance === 75);
    expect(waiting).toHaveLength(2);
    expect(waiting[1]!.at - waiting[0]!.at).toBeCloseTo(1000);
    for (const distance of road.distances) expect(ride.moments.some((moment) => moment.distance === distance)).toBe(true);
    expect(ride.moments.every((moment, index) => index === 0 || moment.at > ride.moments[index - 1]!.at)).toBe(true);
    // slower next to the stop than away from it
    expect(timeAt(ride, 75) - timeAt(ride, 73)).toBeGreaterThan(2 * (timeAt(ride, 40) - timeAt(ride, 38)));
  });

  it('swaps views at the turns, in order, with one always solid', () => {
    expect(turns(road)).toEqual([{ at: 50, uphill: true }, { at: 100, uphill: false }]);
    const { front, rear } = viewKeyframes(road, steadyRide(road, 50), 10);
    expect(inOrder(front) && inOrder(rear)).toBe(true);
    expect(rear.find((frame) => frame.offset === 1 / 3)?.opacity).toBe(1);
    expect(front.find((frame) => frame.offset === 1 / 3)?.opacity).toBe(1);
  });

  it('rolls a wheel by the distance covered', () => {
    const circle = 2 * Math.PI * 10;
    const flat = makeRoad([[0, 0], [circle, 0]]);
    expect(wheelKeyframes(steadyRide(flat, 10), 10).at(-1)!.transform).toBe('rotate(360.0deg)');
    expect(wheelKeyframes(steadyRide(flat, 10), 10, true).at(-1)!.transform).toBe('rotate(-360.0deg)');
  });

  it('plays bursts in order, inside the loop and never on top of each other', () => {
    const frames = burstKeyframes([9990, 1000, 1100, 4000], 10000, { opacity: 0 }, [{ at: 100, opacity: 1 }, { at: 400, opacity: 1 }]);
    expect(inOrder(frames)).toBe(true);
    expect(frames.at(-1)).toEqual({ opacity: 0, offset: 1 });
    // 1100 overlaps 1000, and 9990 is pulled back from the end
    expect(frames.filter((frame) => frame.opacity === 1)).toHaveLength(6);
    expect(frames.every((frame) => (frame.offset as number) <= 1)).toBe(true);
  });
});
