import { describe, expect, it } from 'vitest';
import { distanceAtX, makeRoad, rideKeyframes, turns, viewKeyframes } from './roadRide';

// down, up, down: 3-4-5 triangles
const road = makeRoad([[0, 0], [40, 30], [80, 0], [120, 30]]);

describe('roadRide', () => {
  it('measures the road', () => {
    expect(road.length).toBe(150);
    expect(distanceAtX(road, 60)).toBe(75);
    expect(distanceAtX(road, -5)).toBe(0);
    expect(distanceAtX(road, 500)).toBe(150);
  });

  it('keeps a steady speed and puts the anchor on the road', () => {
    const frames = rideKeyframes(road, [10, 20]);
    expect(frames.map((frame) => frame.offset)).toEqual([0, 1 / 3, 2 / 3, 1]);
    expect(frames[1]!.transform).toBe('translate3d(30.00px, 10.00px, 0)');
  });

  it('swaps views at the turns, in order, with one always solid', () => {
    expect(turns(road)).toEqual([{ at: 50, uphill: true }, { at: 100, uphill: false }]);
    const { front, rear } = viewKeyframes(road, 10);
    for (const frames of [front, rear]) {
      const offsets = frames.map((frame) => frame.offset as number);
      expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
    }
    expect(rear.find((frame) => frame.offset === 1 / 3)?.opacity).toBe(1);
    expect(front.find((frame) => frame.offset === 1 / 3)?.opacity).toBe(1);
  });
});
