import { CHIP_GOO, gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface ChipGroupProps<T extends string | number> {
  label: string;
  options: readonly T[];
  value: T | null;
  onChange: (value: T) => void;
  format?: (value: T) => string;
  /** visually hidden label */
  hideLabel?: boolean;
  className?: string;
  /** after the chips, e.g. M-10.2b's "+ New" */
  trailing?: ReactNode;
}

export function ChipGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  format = String,
  hideLabel = false,
  className,
  trailing,
}: ChipGroupProps<T>) {
  return (
    <fieldset className={className}>
      <legend className={cn('font-head mb-2 block text-[15px] font-semibold text-[#0b0f19] lg:text-[13px]', hideLabel && 'sr-only')}>
        {label}
      </legend>
      <div className="relative flex flex-wrap gap-2">
        <GooeyPill activeKey={value} {...CHIP_GOO} />
        {options.map((option) => {
          const selected = option === value;
          return (
            <button
              key={String(option)}
              type="button"
              aria-pressed={selected}
              data-goo-active={selected}
              onClick={() => onChange(option)}
              className={cn(
                'group font-head rounded-full border-[1.5px] border-[#d0d5dd] bg-white px-3.5 py-1.5 text-[13px] font-semibold transition-colors hover:border-[#0b0f19]',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2',
                selected ? 'text-[#0b0f19]' : 'text-[#344054]',
              )}
            >
              <span className={gooeyLabel}>{format(option)}</span>
            </button>
          );
        })}
        {trailing}
      </div>
    </fieldset>
  );
}
