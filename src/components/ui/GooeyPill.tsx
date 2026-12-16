import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import { GOO_SUPPORTED } from '@/lib/goo';
import { pillTransition } from '@/lib/gooPill';

interface GooeyPillProps {
  /** changes when another option is picked */
  activeKey: string | number | null;
  /** background of the highlight */
  fill: string;
  /** background of its outline, left out for none */
  outline?: string;
  /** px */
  radius?: number;
  /** e.g. a drop shadow */
  className?: string;
}

interface Placed {
  x: number;
  y: number;
  width: number;
  height: number;
  boxWidth: number;
  boxHeight: number;
  forward: boolean;
  /** a stacked list, so the top and bottom edges lead and trail */
  vertical: boolean;
  /** placed without moving: the first time, or after a resize */
  jump: boolean;
}

const OUTLINE = 2;
const RESTING: CSSProperties = { opacity: 0 };

/**
 * the nav's gooey highlight for any row of options. goes first inside a `relative` row, marks the
 * option with data-goo-active, and sits over the options' backgrounds: give their text the gooeyLabel class.
 * options can't be scaled, faded or positioned themselves, or their text ends up underneath
 */
export function GooeyPill({ activeKey, fill, outline, radius = 999, className }: GooeyPillProps) {
  const layerRef = useRef<HTMLSpanElement>(null);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const filterId = `goo-pill-${useId().replace(/:/g, '')}`;

  useLayoutEffect(() => {
    const row = layerRef.current?.parentElement;
    const option = row?.querySelector<HTMLElement>('[data-goo-active="true"]');
    if (!row || !option) {
      setPlaced(null);
      return;
    }
    const measure = (resized: boolean) => {
      // offsets, not getBoundingClientRect: a dialog popping in scales everything
      const next = { x: option.offsetLeft, y: option.offsetTop, width: option.offsetWidth, height: option.offsetHeight };
      const right = Math.max(row.clientWidth, ...[...row.children].map((child) => (child instanceof HTMLElement && child !== layerRef.current ? child.offsetLeft + child.offsetWidth : 0)));
      setPlaced((previous) => {
        if (resized && previous && previous.x === next.x && previous.y === next.y && previous.width === next.width && previous.height === next.height && previous.boxWidth === right) return previous;
        return { ...next, boxWidth: right, boxHeight: row.clientHeight, vertical: Boolean(previous && previous.x === next.x && previous.y !== next.y), forward: previous ? (previous.x === next.x ? next.y >= previous.y : next.x >= previous.x) : true, jump: resized || !previous };
      });
    };
    measure(false);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measure(true));
    observer.observe(row);
    // a font arriving changes the option but not always the row
    observer.observe(option);
    return () => observer.disconnect();
  }, [activeKey]);

  /** the highlight, and a drop that lags behind it and melts back in */
  const shapes = (color: string, inset: number) => {
    if (!placed) return null;
    const { x, y, width, height, boxWidth, boxHeight, forward, vertical, jump } = placed;
    const drop = Math.max(0, Math.min(height * 0.62, 30) - inset * 2);
    return (
      <span className="absolute inset-0" style={GOO_SUPPORTED ? { filter: `url(#${filterId})` } : undefined}>
        <span
          className={cn('absolute motion-reduce:transition-none!', color)}
          style={{
            left: x + inset,
            top: y + inset,
            right: boxWidth - x - width + inset,
            bottom: boxHeight - y - height + inset,
            borderRadius: Math.max(0, radius - inset),
            transition: jump ? 'none' : pillTransition(!vertical, forward),
          }}
        />
        {GOO_SUPPORTED && (
          <span
            className={cn('absolute rounded-full motion-reduce:hidden', color, !jump && 'transition-[left,top] duration-[560ms] ease-[cubic-bezier(0.34,1.45,0.55,1)]')}
            style={{ left: x + (width - drop) / 2, top: y + (height - drop) / 2, width: drop, height: drop }}
          />
        )}
      </span>
    );
  };

  return (
    <span ref={layerRef} aria-hidden="true" className={cn('pointer-events-none absolute top-0 left-0 z-[1]', className)} style={placed ? { width: placed.boxWidth, height: placed.boxHeight } : RESTING}>
      {GOO_SUPPORTED && (
        <svg className="absolute h-0 w-0">
          <defs>
            <filter id={filterId} x="-10%" y="-40%" width="120%" height="180%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
              <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" result="goo" />
              <feComposite in="SourceGraphic" in2="goo" operator="atop" />
            </filter>
          </defs>
        </svg>
      )}
      {outline && shapes(outline, 0)}
      {shapes(fill, outline ? OUTLINE : 0)}
    </span>
  );
}

/** an option's text, over the highlight. presses scale this instead of the option */
export const gooeyLabel = 'relative z-[2] inline-flex items-center transition-transform group-active:scale-95 motion-reduce:group-active:scale-100';

/** the yellow chip highlight */
export const CHIP_GOO = { fill: 'bg-[#eeff00]', outline: 'bg-[#070b19]' } as const;
