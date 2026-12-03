import { cn } from '@/lib/cn';

/** "‹ Calendar" above a heading inside the app shell, same look as the auth screens' Back */
export function BackLink({ label, onClick, className }: { label: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'font-head mb-4 inline-flex items-center gap-1.5 self-start rounded text-[15px] font-semibold text-[#0b0f19] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] lg:mb-3 lg:gap-1 lg:text-[13px]',
        className,
      )}
    >
      <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5">
        <path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {label}
    </button>
  );
}
