import { useRef, type CSSProperties, type ReactNode } from 'react';
import { BlurText } from '@/components/effects/BlurText';
import { cn } from '@/lib/cn';
import { useInView } from './useInView';

/** comes up as it scrolls into view. `wait` staggers a row */
export function Reveal({ children, className, wait = 0, style }: { children: ReactNode; className?: string; wait?: number; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const shown = useInView(ref, { once: true, threshold: 0.15 });
  return (
    <div ref={ref} data-in={shown || undefined} className={cn('launch-reveal', className)} style={{ ...style, ['--wait' as string]: `${wait}ms` }}>
      {children}
    </div>
  );
}

/** a section heading whose words blur in when it's reached */
export function BlurHeading({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const shown = useInView(ref, { once: true, threshold: 0.3 });
  return (
    <h2 ref={ref} className={cn('font-serif', className)}>
      {shown ? <BlurText text={text} stagger={80} /> : <span className="motion-safe:opacity-0">{text}</span>}
    </h2>
  );
}
