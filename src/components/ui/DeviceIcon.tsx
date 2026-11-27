import type { DeviceType } from '@/lib/device';
import { cn } from '@/lib/cn';

/** Small outline icon for a device type, in a rounded tile. */
export function DeviceIcon({ type, className }: { type: DeviceType; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#e4e7ec] bg-[#f9fafb] text-[#344054]',
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {type === 'phone' && (
          <>
            <rect x="7" y="2.5" width="10" height="19" rx="2.2" />
            <path d="M11 18.5h2" />
          </>
        )}
        {type === 'tablet' && (
          <>
            <rect x="4.5" y="2.5" width="15" height="19" rx="2.2" />
            <path d="M11 18.5h2" />
          </>
        )}
        {type === 'computer' && (
          <>
            <rect x="4" y="4.5" width="16" height="11" rx="1.6" />
            <path d="M2 19.5h20" />
          </>
        )}
      </svg>
    </span>
  );
}
