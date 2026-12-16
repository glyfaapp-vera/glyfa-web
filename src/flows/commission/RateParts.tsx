import { AdaptiveStepper } from '@/components/ui/AdaptiveStepper';
import { CHIP_GOO, gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { cn } from '@/lib/cn';

interface RateStepperProps {
  value: number;
  onChange: (value: number) => void;
  /** read out with the buttons */
  label: string;
  format: (value: number) => string;
  step: number;
  max: number;
  disabled?: boolean;
  /** lg: the one figure of the page */
  size?: 'md' | 'lg';
}

/** the gooey stepper for rates. an odd value (13%) steps to the next round one */
export function RateStepper({ value, onChange, step, max, size = 'md', ...props }: RateStepperProps) {
  return (
    <AdaptiveStepper
      {...props}
      size={size}
      value={value}
      max={max}
      step={step}
      valueWidth={size === 'lg' ? 140 : 66}
      onChange={(next) => onChange(next > value ? Math.min(max, Math.floor(value / step) * step + step) : Math.max(0, Math.ceil(value / step) * step - step))}
    />
  );
}

export function RateChips<T extends number | string>({ label, options, value, format, onChange }: { label: string; options: readonly T[]; value: T | null; format: (value: T) => string; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="relative flex flex-wrap gap-2">
      <GooeyPill activeKey={value} {...CHIP_GOO} />
      {options.map((option) => (
        <button
          key={String(option)}
          type="button"
          aria-pressed={option === value}
          data-goo-active={option === value}
          onClick={() => onChange(option)}
          className={cn(
            'group font-body h-10 whitespace-nowrap rounded-full border-[1.5px] border-[#dce2eb] bg-white px-4 text-[14px] font-semibold text-[#070b19] transition-colors hover:border-[#070b19]',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2',
          )}
        >
          <span className={gooeyLabel}>{format(option)}</span>
        </button>
      ))}
    </div>
  );
}
