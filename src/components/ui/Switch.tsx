import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface SwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** accessible name, the switch has no visible text */
  label: string;
  /** lg is the 44x26 toggle from the landing page designs */
  size?: 'md' | 'lg';
}

const SIZES = {
  md: { track: 'h-[22px] w-[38px]', knob: 'h-4 w-4', on: 'left-[18px]', off: 'left-[2px]' },
  lg: { track: 'h-[26px] w-[44px]', knob: 'h-5 w-5', on: 'left-[21px]', off: 'left-[2px]' },
};

export function Switch({ checked, onChange, label, className, disabled, size = 'md', ...rest }: SwitchProps) {
  const dims = SIZES[size];
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex shrink-0 items-center rounded-full border transition-colors duration-200',
        dims.track,
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2',
        checked ? 'border-[#0b0f19] bg-[#0b0f19]' : 'border-[#d0d5dd] bg-[#e4e7ec]',
        disabled && 'cursor-not-allowed opacity-60',
        className,
      )}
      {...rest}
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute top-1/2 -translate-y-1/2 rounded-full transition-[left,background-color] duration-200 motion-reduce:transition-none',
          dims.knob,
          checked ? `${dims.on} bg-[#eeff00]` : `${dims.off} bg-white shadow-[0_1px_2px_rgba(16,24,40,0.2)]`,
        )}
      />
    </button>
  );
}
