import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface SwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** accessible name, the switch has no visible text */
  label: string;
  /** lg is the 44x26 toggle from the landing page designs, glass the 44x24 one on the pricing section, xl the 46x28 one on the customer booking page */
  size?: 'md' | 'lg' | 'glass' | 'xl';
  /** the customer booking page's switch keeps a white knob when on */
  whiteKnob?: boolean;
  /** dark: white-glass track for dark backgrounds (landing pricing) */
  tone?: 'light' | 'dark';
}

const SIZES = {
  md: { track: 'h-[22px] w-[38px]', knob: 'h-4 w-4', on: 'left-[18px]', off: 'left-[2px]' },
  lg: { track: 'h-[26px] w-[44px]', knob: 'h-5 w-5', on: 'left-[21px]', off: 'left-[2px]' },
  glass: { track: 'h-6 w-11', knob: 'h-[18px] w-[18px]', on: 'left-[22px]', off: 'left-[2px]' },
  xl: { track: 'h-7 w-[46px]', knob: 'h-[22px] w-[22px]', on: 'left-[20px]', off: 'left-[2px]' },
};

// the dark track's on state isn't designed yet: yellow knob on a solid white track
const TONES = {
  light: {
    track: { on: 'border-[#0b0f19] bg-[#0b0f19]', off: 'border-[#d0d5dd] bg-[#e4e7ec]' },
    knob: { on: 'bg-[#eeff00]', off: 'bg-white shadow-[0_1px_2px_rgba(16,24,40,0.2)]' },
    ring: 'focus-visible:ring-[#0b0f19]',
  },
  dark: {
    track: { on: 'border-white bg-white', off: 'border-white/30 bg-white/[0.18]' },
    knob: { on: 'bg-[#121214]', off: 'bg-white' },
    ring: 'focus-visible:ring-white focus-visible:ring-offset-[#141415]',
  },
};

export function Switch({ checked, onChange, label, className, disabled, size = 'md', tone = 'light', whiteKnob = false, ...rest }: SwitchProps) {
  const dims = SIZES[size];
  const colors = TONES[tone];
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
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        colors.ring,
        checked ? colors.track.on : colors.track.off,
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
          checked ? `${dims.on} ${whiteKnob ? 'bg-white' : colors.knob.on}` : `${dims.off} ${colors.knob.off}`,
        )}
      />
    </button>
  );
}
