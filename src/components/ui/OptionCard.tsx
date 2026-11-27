import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface OptionCardProps {
  title: string;
  description?: string;
  badge?: string;
  icon?: ReactNode;
  selected?: boolean;
  disabled?: boolean;
  onSelect: () => void;
  className?: string;
}

export function OptionCard({
  title,
  description,
  badge,
  icon,
  selected = false,
  disabled = false,
  onSelect,
  className,
}: OptionCardProps) {
  return (
    <button
      type="button"
      // Toggle-button semantics: honest without needing a radiogroup + arrow keys.
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        'group flex w-full items-start justify-between gap-3 rounded-[12px] border-2 p-4 text-left transition duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2',
        disabled
          ? 'cursor-not-allowed border-[#e4e7ec] bg-[#eef1f5] text-[#667085] opacity-70'
          : selected
            ? 'border-[#0b0f19] bg-[#eeff00]/25 text-[#0b0f19] shadow-[0_3px_0_#0b0f19]'
            : 'border-[#d0d5dd] bg-white text-[#101828] hover:border-[#0b0f19] hover:bg-[#f9fafb]',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        {icon && (
          <span
            aria-hidden="true"
            className={cn(
              'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border',
              selected
                ? 'border-[#0b0f19] bg-[#eeff00] text-[#0b0f19]'
                : 'border-[#e4e7ec] bg-[#f9fafb] text-[#344054]',
            )}
          >
            {icon}
          </span>
        )}
        <div>
          <div className="flex items-center gap-2">
            <span className="font-head text-[15px] font-semibold text-[#0b0f19]">
              {title}
            </span>
            {badge && (
              <span className="font-head rounded-full border border-[#0b0f19] bg-[#eeff00] px-2 py-0.5 text-[11px] font-semibold text-[#0b0f19]">
                {badge}
              </span>
            )}
          </div>
          {description && (
            <p className="font-body mt-1 text-[13px] leading-[1.45] text-[#5b6475]">
              {description}
            </p>
          )}
        </div>
      </div>

      <span
        aria-hidden="true"
        className={cn(
          'mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition',
          selected
            ? 'border-[#0b0f19] bg-[#0b0f19]'
            : cn('border-[#98a2b3] bg-white', !disabled && 'group-hover:border-[#0b0f19]'),
        )}
      >
        {selected && <span className="h-2 w-2 rounded-full bg-[#eeff00]" />}
      </span>
    </button>
  );
}
