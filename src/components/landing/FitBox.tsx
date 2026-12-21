import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

// shows a fixed-size composition (drawn at width x height) shrunk to fit the width it's given,
// for the desktop artwork on phones. the box keeps the composition's proportions.
// the width comes from a ResizeObserver, which reports it after layout and before the first
// paint, so the page never stops to measure (no forced reflow) and the art never shows unscaled
export function FitBox({ width, height, children, className }: { width: number; height: number; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const artRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const box = ref.current;
    const art = artRef.current;
    if (!box || !art) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) art.style.transform = `scale(${entry.contentRect.width / width})`;
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [width]);

  return (
    <div ref={ref} className={cn('relative w-full overflow-hidden', className)} style={{ aspectRatio: `${width} / ${height}` }}>
      <div ref={artRef} className="absolute top-0 left-0 origin-top-left" style={{ width, height }}>
        {children}
      </div>
    </div>
  );
}
