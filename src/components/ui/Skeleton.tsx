import './motion.css';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

// ---------------------------------------------------------------------------
// Wrapper
// ---------------------------------------------------------------------------

export interface SkeletonProps {
  /** While true, the pieces shimmer. Setting false only stops the shimmer. */
  loading?: boolean;
  /** One sweep across the screen, in seconds. */
  duration?: number;
  baseColor?: string;
  highlightColor?: string;
  /** Read out to screen readers while loading. */
  label?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Wrap placeholder shapes in one Skeleton. Every piece paints the same gradient fixed
 * to the screen, so a single angled band of light crosses all of them together, in
 * sync, and never lights the gaps. Only the background position animates.
 * With reduced motion turned on, pieces are plain boxes.
 */
export function Skeleton({
  loading = true,
  duration = 2.2,
  baseColor = '#eef1f5',
  highlightColor = '#f9fafb',
  label = 'Loading',
  className,
  children,
}: SkeletonProps) {
  const style = {
    '--skeleton-duration': `${duration}s`,
    '--skeleton-base': baseColor,
    '--skeleton-highlight': highlightColor,
  } as CSSProperties;

  return (
    <div aria-busy={loading} className={cn(!loading && 'skeleton-paused', className)} style={style}>
      {loading && (
        <span role="status" className="sr-only">
          {label}
        </span>
      )}
      <div aria-hidden="true">{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

interface PieceProps {
  className?: string;
  style?: CSSProperties;
}

/** Rectangle: cards, rows, buttons, images. Size it with className. */
export function SkeletonBox({ className, style }: PieceProps) {
  return <div className={cn('skeleton-piece rounded-[12px]', className)} style={style} />;
}

/** A line of text. `width` is a CSS width, e.g. "60%" or "120px". */
export function SkeletonLine({ width = '100%', className, style }: PieceProps & { width?: string }) {
  return <div className={cn('skeleton-piece h-3 rounded-full', className)} style={{ width, ...style }} />;
}

/** Circle: avatars and icons. */
export function SkeletonCircle({ size = 36, className, style }: PieceProps & { size?: number }) {
  return (
    <div
      className={cn('skeleton-piece shrink-0 rounded-full', className)}
      style={{ width: size, height: size, ...style }}
    />
  );
}

// ---------------------------------------------------------------------------
// No-flash timing
// ---------------------------------------------------------------------------

/**
 * Decides when to show a skeleton so fast loads don't flicker:
 *  - wait `delay` ms before showing it (fast responses never show it at all)
 *  - once shown, keep it at least `minDuration` ms so it doesn't blink away
 */
export function useSkeletonTiming(loading: boolean, { delay = 150, minDuration = 400 } = {}) {
  const [showSkeleton, setShowSkeleton] = useState(false);
  const shownAt = useRef<number | null>(null);

  useEffect(() => {
    if (loading) {
      const timer = window.setTimeout(() => {
        shownAt.current = Date.now();
        setShowSkeleton(true);
      }, delay);
      return () => window.clearTimeout(timer);
    }

    if (shownAt.current === null) return;
    const elapsed = Date.now() - shownAt.current;
    const timer = window.setTimeout(() => {
      shownAt.current = null;
      setShowSkeleton(false);
    }, Math.max(0, minDuration - elapsed));
    return () => window.clearTimeout(timer);
  }, [loading, delay, minDuration]);

  return {
    /** Render the skeleton. */
    showSkeleton,
    /** Render the real content (loading finished and the skeleton has had its minimum time). */
    showContent: !loading && !showSkeleton,
  };
}

/** Fades real content in where the skeleton was. */
export function SkeletonReveal({ children }: { children: ReactNode }) {
  return <div className="animate-step">{children}</div>;
}

// ---------------------------------------------------------------------------
// Presets matching our screens (so nothing jumps when content arrives)
// ---------------------------------------------------------------------------

/** Bordered rows like ListRow, optionally with a leading icon and trailing pill. */
export function ListRowsSkeleton({
  rows = 3,
  withIcon = false,
  withPill = true,
}: {
  rows?: number;
  withIcon?: boolean;
  withPill?: boolean;
}) {
  return (
    <Skeleton>
      <ul className="flex flex-col gap-2.5">
        {Array.from({ length: rows }, (_, index) => (
          <li
            key={index}
            className="flex items-center gap-3 rounded-[12px] border border-[#e4e7ec] bg-white px-[15px] py-3 lg:px-3.5"
          >
            {withIcon && <SkeletonBox className="h-9 w-9 rounded-[10px]" />}
            <div className="flex min-w-0 flex-1 flex-col gap-2 py-0.5">
              <SkeletonLine width={['55%', '45%', '62%', '50%', '58%'][index % 5]} />
              <SkeletonLine width={['75%', '68%', '80%', '72%', '64%'][index % 5]} className="h-2.5" />
            </div>
            {withPill && <SkeletonBox className="h-5 w-14 rounded-full" />}
          </li>
        ))}
      </ul>
    </Skeleton>
  );
}
