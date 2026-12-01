import { cn } from '@/lib/cn';
import { initialsFor } from './profileRules';

interface LogoBadgeProps {
  name: string;
  /** photo URL, initials when missing */
  src?: string | null;
  size?: 'sm' | 'lg';
  className?: string;
  /** photo only, fires once it has loaded */
  onLoad?: () => void;
  onError?: () => void;
}

// from the components page: yellow square with the initials, or the logo photo in the same box
export function LogoBadge({ name, src, size = 'sm', className, onLoad, onError }: LogoBadgeProps) {
  const box = size === 'lg' ? 'h-[72px] w-[72px] rounded-[18px] text-[26px]' : 'h-10 w-10 rounded-[10px] text-[14px]';

  if (src) {
    return (
      <img
        src={src}
        alt={`${name} logo`}
        onLoad={onLoad}
        onError={onError}
        className={cn('shrink-0 border-2 border-[#0b0f19] object-cover', box, className)}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        'font-head inline-flex shrink-0 items-center justify-center border-2 border-[#0b0f19] bg-[#eeff00] font-bold text-[#0b0f19]',
        box,
        className,
      )}
    >
      {initialsFor(name)}
    </span>
  );
}
