import { useEffect, useRef, type CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import './shineBorder.css';

interface ShineBorderProps {
  /** one colour, or several it passes through */
  color: string | readonly string[];
  /** px */
  width?: number;
  /** seconds for one loop round the card */
  duration?: number;
  /** seconds into the loop it starts, so cards side by side don't move in step */
  offset?: number;
  className?: string;
}

// a thin light that travels round its parent's edge (Magic UI's shine border). the parent
// needs position: relative; this takes its corner radius. runs only while on screen,
// and not at all for people who've asked for less motion
export function ShineBorder({ color, width = 1, duration = 14, offset = 0, className }: ShineBorderProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => element.toggleAttribute('data-running', Boolean(entry?.isIntersecting)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const colors = typeof color === 'string' ? color : color.join(',');
  return (
    <div ref={ref} aria-hidden="true" className={cn('shine-border', className)} style={{ padding: width }}>
      <div
        className="shine-border-light"
        style={
          {
            backgroundImage: `radial-gradient(transparent, transparent, ${colors}, transparent, transparent)`,
            animationDuration: `${duration}s`,
            animationDelay: `-${offset}s`,
          } as CSSProperties
        }
      />
    </div>
  );
}
