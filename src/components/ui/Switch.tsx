import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface SwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** accessible name, the switch has no visible text */
  label: string;
}

// from the business profile components: dark track + yellow knob when on, grey when off
export function Switch({ checked, onChange, label, className, disabled, ...rest }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full border transition-colors duration-200',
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
          'absolute top-1/2 h-4 w-4 -translate-y-1/2 rounded-full transition-[left,background-color] duration-200 motion-reduce:transition-none',
          checked ? 'left-[18px] bg-[#eeff00]' : 'left-[2px] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.2)]',
        )}
      />
    </button>
  );
}
