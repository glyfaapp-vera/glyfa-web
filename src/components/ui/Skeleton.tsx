import './motion.css';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface SkeletonProps {
  /** false only stops the shimmer */
  loading?: boolean;
  /** seconds per sweep */
  duration?: number;
  baseColor?: string;
  highlightColor?: string;
  /** sr-only status text */
  label?: string;
  className?: string;
  children: ReactNode;
}

/** put all pieces in one Skeleton so they share the sweep (see motion.css) */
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

interface PieceProps {
  className?: string;
  style?: CSSProperties;
}

/** size it with className */
export function SkeletonBox({ className, style }: PieceProps) {
  return <div className={cn('skeleton-piece rounded-[12px]', className)} style={style} />;
}

/** `width` is any CSS width */
export function SkeletonLine({ width = '100%', className, style }: PieceProps & { width?: string }) {
  return <div className={cn('skeleton-piece h-3 rounded-full', className)} style={{ width, ...style }} />;
}

export function SkeletonCircle({ size = 36, className, style }: PieceProps & { size?: number }) {
  return (
    <div
      className={cn('skeleton-piece shrink-0 rounded-full', className)}
      style={{ width: size, height: size, ...style }}
    />
  );
}

/** waits `delay` ms before showing, then stays up for at least `minDuration` ms */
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
    showSkeleton,
    /** loaded and the skeleton has had its min time */
    showContent: !loading && !showSkeleton,
  };
}

export function SkeletonReveal({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={className ? `animate-step ${className}` : 'animate-step'}>{children}</div>;
}

/** same box as ListRow so nothing jumps */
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
