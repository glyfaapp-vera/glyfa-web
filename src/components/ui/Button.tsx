import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

type ButtonVariant = 'primary' | 'outline';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  fullWidth?: boolean;
  children: ReactNode;
}

const baseClasses =
  'font-head inline-flex h-12 items-center justify-center gap-2 rounded-[10px] px-4 text-[15px] font-semibold ' +
  'transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2';

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#eeff00] text-[#0b0f19] border-2 border-[#0b0f19] shadow-[0_4px_0_#0b0f19] ' +
    'hover:brightness-95 active:translate-y-0.5 active:shadow-[0_2px_0_#0b0f19]',
  outline:
    'bg-white text-[#0b0f19] border-2 border-[#0b0f19] hover:bg-[#f9fafb] active:translate-y-0.5',
};

const disabledClasses =
  'bg-[#eef1f5] text-[#667085] border-2 border-[#e4e7ec] shadow-none cursor-not-allowed';

export function Button({
  variant = 'primary',
  loading = false,
  fullWidth = false,
  disabled = false,
  children,
  className,
  type = 'button',
  ...rest
}: ButtonProps) {
  const isBlocked = disabled || loading;

  return (
    <button
      type={type}
      disabled={isBlocked}
      aria-busy={loading || undefined}
      className={cn(
        baseClasses,
        // Only a real `disabled` gets the grey look; loading keeps the variant's colours.
        disabled ? disabledClasses : variantClasses[variant],
        loading && 'cursor-wait opacity-75 shadow-none active:translate-y-0',
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading && (
        <>
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current"
          />
          <span className="sr-only">Loading</span>
        </>
      )}
      <span>{children}</span>
    </button>
  );
}