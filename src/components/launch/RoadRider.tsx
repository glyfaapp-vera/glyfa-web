import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { distanceAtX, placeAt, rideKeyframes, viewKeyframes, type Point, type Road } from '@/lib/roadRide';
import { useMediaQuery } from '@/lib/useMediaQuery';

interface RoadRiderProps {
  road: Road;
  /** the spot on the artwork that touches the road */
  anchor: Point;
  /** where on the road it starts: the x it's drawn at in the design */
  startX: number;
  /** px a second, in the illustration's own px */
  speed: number;
  /** false while it's off screen */
  playing: boolean;
  /** the front, seen going down the road */
  children: ReactNode;
  /** seen from behind, going up */
  rear?: ReactNode;
}

// road px over which the bus changes from one view to the other at a bend
const BLEND = 14;

/** carries something along a road, round and round. it stays where it's drawn for reduced motion */
export function RoadRider({ road, anchor, startX, speed, playing, children, rear }: RoadRiderProps) {
  const ref = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const rearRef = useRef<HTMLDivElement>(null);
  const rides = useRef<Animation[]>([]);
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [anchorX, anchorY] = anchor;
  const hasRear = rear !== undefined;

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || still) return;
    const timing: KeyframeAnimationOptions = { duration: (road.length / speed) * 1000, iterations: Infinity, easing: 'linear' };
    const started = [element.animate(rideKeyframes(road, [anchorX, anchorY]), timing)];
    if (hasRear && frontRef.current && rearRef.current) {
      const views = viewKeyframes(road, BLEND);
      started.push(frontRef.current.animate(views.front, timing), rearRef.current.animate(views.rear, timing));
    }
    for (const ride of started) {
      ride.pause();
      ride.currentTime = (distanceAtX(road, startX) / speed) * 1000;
    }
    rides.current = started;
    return () => {
      started.forEach((ride) => ride.cancel());
      rides.current = [];
    };
  }, [road, anchorX, anchorY, startX, speed, still, hasRear]);

  useLayoutEffect(() => {
    rides.current.forEach((ride) => (playing ? ride.play() : ride.pause()));
  }, [playing, road, anchorX, anchorY, startX, speed, still, hasRear]);

  const next = road.points.findIndex((point) => point[0] >= startX);
  const [x0, y0] = road.points[Math.max(0, next - 1)]!;
  const [x1, y1] = road.points[next]!;
  const start: Point = [startX, y0 + ((startX - x0) / (x1 - x0 || 1)) * (y1 - y0)];

  return (
    <div ref={ref} className="absolute top-0 left-0 will-change-transform" style={{ transform: placeAt(start, anchor) }}>
      <div ref={frontRef}>{children}</div>
      {hasRear && (
        <div ref={rearRef} className="absolute inset-0 opacity-0">
          {rear}
        </div>
      )}
    </div>
  );
}
