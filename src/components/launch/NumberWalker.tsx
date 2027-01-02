import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import walker from '@/assets/launch/number-walker.svg?raw';

/** space between the last digit and the walker, which leaves room for the cursor */
const GAP = 7;
const STOPS_AFTER_MS = 380;

/**
 * someone from the street who walks along behind a number as it's typed, turns round when digits
 * are deleted, and jumps and waves when it's complete. sits over the input, in the same font
 */
export function NumberWalker({ value, done }: { value: string; done: boolean }) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const walkerRef = useRef<HTMLSpanElement>(null);
  const lastX = useRef(0);
  const lastValue = useRef('');
  const [x, setX] = useState(0);
  const [back, setBack] = useState(false);
  const [walking, setWalking] = useState(false);

  useLayoutEffect(() => {
    if (value === lastValue.current) return;
    lastValue.current = value;
    const end = (rootRef.current?.offsetWidth ?? 0) - (walkerRef.current?.offsetWidth ?? 0) - 4;
    // leaving: they go from where they are
    const next = value ? Math.max(0, Math.min(end, (textRef.current?.offsetWidth ?? 0) + GAP)) : lastX.current;
    if (next !== lastX.current) setBack(next < lastX.current);
    lastX.current = next;
    setX(next);
    setWalking(value !== '');
  }, [value]);

  useEffect(() => {
    if (!walking) return;
    const timer = window.setTimeout(() => {
      setWalking(false);
      setBack(false);
    }, STOPS_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [walking, value]);

  return (
    <span ref={rootRef} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <span ref={textRef} className="invisible absolute top-0 left-0 text-[16px] whitespace-pre">
        {value}
      </span>
      <span
        ref={walkerRef}
        data-shown={value !== '' || undefined}
        data-walking={walking || undefined}
        data-back={back || undefined}
        data-done={done || undefined}
        className="number-walker absolute bottom-0 left-0 h-[38px] lg:h-[46px]"
        style={{ ['--x' as string]: `${x}px` }}
      >
        {/* our own drawing */}
        <span className="number-walker-turn block h-full" dangerouslySetInnerHTML={{ __html: walker }} />
      </span>
    </span>
  );
}
