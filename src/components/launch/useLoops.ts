import { useLayoutEffect, useRef, type RefObject } from 'react';

/**
 * looping animations that share one clock. `start` makes them on the element (keep it outside the
 * component, or stable); they all stop and carry on together
 */
export function useLoops(ref: RefObject<HTMLElement | null>, start: ((element: HTMLElement) => Animation[]) | null, playing: boolean) {
  const loops = useRef<Animation[]>([]);

  useLayoutEffect(() => {
    if (!ref.current || !start) return;
    loops.current = start(ref.current);
    loops.current.forEach((loop) => loop.pause());
    return () => {
      loops.current.forEach((loop) => loop.cancel());
      loops.current = [];
    };
  }, [ref, start]);

  useLayoutEffect(() => {
    loops.current.forEach((loop) => (playing ? loop.play() : loop.pause()));
  }, [playing, start]);
}
