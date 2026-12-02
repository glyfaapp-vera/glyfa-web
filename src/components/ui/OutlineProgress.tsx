import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface OutlineProgressProps {
  /** 0 to 100, null hides the outline and badge */
  progress: number | null;
  /** corner radius of the card it wraps, px */
  radius?: number;
  /** accessible name while progress is shown, e.g. "Uploading your logo" */
  label: string;
  className?: string;
  children: ReactNode;
}

const STROKE = 2.5;

/** rounded rect starting at top centre, running clockwise, so the line grows from under the badge */
function outlinePath(width: number, height: number, radius: number) {
  const inset = STROKE / 2;
  const x0 = inset;
  const y0 = inset;
  const x1 = width - inset;
  const y1 = height - inset;
  const r = Math.max(0, Math.min(radius - inset, (width - STROKE) / 2, (height - STROKE) / 2));
  const arc = (x: number, y: number) => `A ${r} ${r} 0 0 1 ${x} ${y}`;
  return [
    `M ${width / 2} ${y0}`,
    `H ${x1 - r}`,
    arc(x1, y0 + r),
    `V ${y1 - r}`,
    arc(x1 - r, y1),
    `H ${x0 + r}`,
    arc(x0, y1 - r),
    `V ${y0 + r}`,
    arc(x0 + r, y0),
    'Z',
  ].join(' ');
}

/**
 * Draws progress around the edge of whatever it wraps, with a % badge on the top edge.
 * Follows real progress; the line only eases between the values it's given.
 */
export function OutlineProgress({ progress, radius = 16, label, className, children }: OutlineProgressProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const active = progress !== null;
  const value = Math.round(Math.max(0, Math.min(100, progress ?? 0)));

  useLayoutEffect(() => {
    const element = boxRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.target.getBoundingClientRect();
      setBox({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={boxRef}
      className={cn('relative', className)}
      role={active ? 'progressbar' : undefined}
      aria-label={active ? label : undefined}
      aria-valuemin={active ? 0 : undefined}
      aria-valuemax={active ? 100 : undefined}
      aria-valuenow={active ? value : undefined}
    >
      {children}

      {box.width > 0 && (
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${box.width} ${box.height}`}
          className={cn(
            'pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-300 ease-out',
            active ? 'opacity-100' : 'opacity-0',
          )}
        >
          {/* track */}
          <path d={outlinePath(box.width, box.height, radius)} fill="none" stroke="#e4e7ec" strokeWidth={STROKE} />
          <path
            d={outlinePath(box.width, box.height, radius)}
            fill="none"
            stroke="#0b0f19"
            strokeWidth={STROKE}
            strokeLinecap="round"
            pathLength={100}
            // a little over 100 at the end so the round cap closes the loop cleanly
            strokeDasharray={`${value >= 100 ? 101 : value} 200`}
            className="transition-[stroke-dasharray] duration-200 ease-linear motion-reduce:transition-none"
          />
        </svg>
      )}

      <span
        aria-hidden="true"
        className={cn(
          'font-head pointer-events-none absolute -top-[11px] left-1/2 -translate-x-1/2 rounded-full border-[1.5px] border-[#0b0f19] bg-[#eeff00] px-2 py-px text-[11px] font-semibold text-[#0b0f19] tabular-nums',
          'transition-[opacity,translate,filter] duration-300 ease-out motion-reduce:transition-none',
          active ? 'translate-y-0 opacity-100 blur-0' : '-translate-y-2 opacity-0 blur-[2px]',
        )}
      >
        {value}%
      </span>
    </div>
  );
}
