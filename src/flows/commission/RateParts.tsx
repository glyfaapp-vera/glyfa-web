import { TweenNumber } from '@/components/effects/TweenNumber';
import { cn } from '@/lib/cn';
import { RoundButton } from '../calendar/CalendarControls';
import plus from '@/assets/icons/plus.svg';

// a bare minus, drawn so it needs no extra asset
const minus = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M2 10h16" stroke="#070B19" stroke-width="2" stroke-linecap="round"/></svg>')}`;

interface RateStepperProps {
  value: number;
  onChange: (value: number) => void;
  /** read out with the buttons */
  label: string;
  format: (value: number) => string;
  step: number;
  max: number;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const SIZES = {
  sm: { button: 'h-[30px] w-[30px]', value: 'min-w-[42px] text-[15px] lg:text-[16px]', gap: 'gap-2' },
  md: { button: 'h-8 w-8 lg:h-10 lg:w-10', value: 'min-w-[44px] text-[16px] lg:min-w-[72px] lg:text-[32px]', gap: 'gap-2 lg:gap-3' },
  lg: { button: 'h-[52px] w-[52px]', value: 'min-w-[140px] text-[56px] lg:text-[64px]', gap: 'gap-4 lg:gap-5' },
};

/** the round minus and plus of the M-36 design. the number counts to its new value */
export function RateStepper({ value, onChange, label, format, step, max, disabled = false, size = 'sm' }: RateStepperProps) {
  const dims = SIZES[size];
  // an odd value (13%) steps to the next round one
  const down = () => onChange(Math.max(0, Math.ceil(value / step) * step - step));
  const up = () => onChange(Math.min(max, Math.floor(value / step) * step + step));
  return (
    <div role="group" aria-label={label} className={cn('flex shrink-0 items-center justify-center', dims.gap)}>
      <RoundButton icon={minus} label={`${label}: less`} disabled={disabled || value <= 0} onClick={down} className={dims.button} />
      <span aria-live="polite" className={cn('font-head text-center font-semibold leading-[1.5] text-[#070b19]', dims.value)}>
        <TweenNumber value={value} format={format} duration={280} />
      </span>
      <RoundButton icon={plus} label={`${label}: more`} disabled={disabled || value >= max} onClick={up} className={dims.button} />
    </div>
  );
}

export function RateChips<T extends number | string>({ label, options, value, format, onChange }: { label: string; options: readonly T[]; value: T | null; format: (value: T) => string; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={String(option)}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={cn(
            'font-body h-10 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold text-[#070b19] transition active:scale-95 motion-reduce:active:scale-100',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2',
            option === value ? 'border-2 border-[#070b19] bg-[#eeff00]' : 'border-[1.5px] border-[#dce2eb] bg-white hover:border-[#070b19]',
          )}
        >
          {format(option)}
        </button>
      ))}
    </div>
  );
}
