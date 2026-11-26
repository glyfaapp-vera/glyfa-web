import { cn } from '@/lib/cn';

export interface AuthProgressProps {
  /** Zero-based index of the current step. */
  current: number;
  total: number;
}

/**
 * Dashed progress bar: finished steps are short dark dashes, the current step is a
 * longer dark dash, and upcoming steps are short light dashes (white on the mobile
 * gradient, light grey on desktop).
 */
export function AuthProgress({ current, total }: AuthProgressProps) {
  return (
    <div
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current + 1}
      aria-label={`Step ${current + 1} of ${total}`}
      className="flex items-center gap-1 lg:gap-1.5"
    >
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={cn(
            'h-[3px] rounded-full transition-all duration-300 lg:h-1',
            index === current ? 'w-[30px] bg-[#0b0f19] lg:w-6' : 'w-3.5 lg:w-3',
            index < current && 'bg-[#0b0f19]',
            index > current && 'bg-white lg:bg-[#e4e7ec]',
          )}
        />
      ))}
    </div>
  );
}
