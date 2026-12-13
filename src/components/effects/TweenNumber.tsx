import { useEffect, useRef, useState } from 'react';

interface TweenNumberProps {
  value: number;
  /** turns the in-between numbers into text, e.g. 20250 -> "₦20,250" */
  format: (value: number) => string;
  /** ms */
  duration?: number;
  className?: string;
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

// CountUp's sibling: shows the value as is, then counts from the old number to the new one
// whenever it changes (the pricing switch). screen readers get the final figure straight away
export function TweenNumber({ value, format, duration = 700, className }: TweenNumberProps) {
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);

  useEffect(() => {
    const from = shownRef.current;
    if (from === value) return;
    const set = (next: number) => {
      shownRef.current = next;
      setShown(next);
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      set(value);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      set(Math.round(from + (value - from) * easeOut(t)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);

  return (
    <span className={className}>
      <span aria-hidden="true">{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}
