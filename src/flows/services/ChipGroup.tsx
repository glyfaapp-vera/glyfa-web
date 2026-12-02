import { cn } from '@/lib/cn';

interface ChipGroupProps<T extends string | number> {
  label: string;
  options: readonly T[];
  value: T | null;
  onChange: (value: T) => void;
  format?: (value: T) => string;
  /** hide the label visually (e.g. when the screen already says it) */
  hideLabel?: boolean;
  className?: string;
}

// single-choice pills, yellow when picked (same look as the trade chips)
export function ChipGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  format = String,
  hideLabel = false,
  className,
}: ChipGroupProps<T>) {
  return (
    <fieldset className={className}>
      <legend className={cn('font-head mb-2 block text-[15px] font-semibold text-[#0b0f19] lg:text-[13px]', hideLabel && 'sr-only')}>
        {label}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = option === value;
          return (
            <button
              key={String(option)}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option)}
              className={cn(
                'font-head rounded-full border-[1.5px] px-3.5 py-1.5 text-[13px] font-semibold transition active:scale-95',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2',
                selected ? 'border-[#0b0f19] bg-[#eeff00] text-[#0b0f19]' : 'border-[#d0d5dd] bg-white text-[#344054] hover:border-[#0b0f19]',
              )}
            >
              {format(option)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
