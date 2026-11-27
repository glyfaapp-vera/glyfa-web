import { useState, type ButtonHTMLAttributes, type PointerEvent, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

type ButtonVariant = 'primary' | 'outline';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  fullWidth?: boolean;
  children: ReactNode;
}

const baseClasses =
  'font-head relative isolate inline-flex h-12 items-center justify-center gap-2 overflow-hidden rounded-[10px] px-4 text-[15px] font-semibold lg:h-[50px] lg:text-[14px] ' +
  'transition duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2';

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#eeff00] text-[#0b0f19] border-2 border-[#0b0f19] shadow-[0_4px_0_#0b0f19] ' +
    'active:translate-y-0.5 active:shadow-[0_2px_0_#0b0f19]',
  outline:
    'bg-white text-[#0b0f19] border-[1.5px] border-[#0b0f19] active:translate-y-0.5',
};

/** Colour that spreads from the cursor on hover: yellow buttons fill white, white buttons fill yellow. */
const spotColors: Record<ButtonVariant, string> = {
  primary: '#ffffff',
  outline: '#eeff00',
};

// Matches the design: flat grey, no border, no shadow.
const disabledClasses = 'bg-[#eef1f5] text-[#667085] border-0 shadow-none cursor-not-allowed';

interface Spot {
  x: number;
  y: number;
  /** Big enough to cover the button from the point the cursor entered. */
  radius: number;
  visible: boolean;
}

export function Button({
  variant = 'primary',
  loading = false,
  fullWidth = false,
  disabled = false,
  children,
  className,
  type = 'button',
  onPointerEnter,
  onPointerLeave,
  ...rest
}: ButtonProps) {
  const isBlocked = disabled || loading;
  const [spot, setSpot] = useState<Spot>({ x: 0, y: 0, radius: 0, visible: false });

  // Spot fill: a circle grows from where the mouse came in, and shrinks back toward
  // where it leaves. Mouse only, so taps on phones don't leave a stuck fill.
  function moveSpot(event: PointerEvent<HTMLButtonElement>, visible: boolean) {
    if (event.pointerType !== 'mouse') return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const radius = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y));
    setSpot({ x, y, radius, visible });
  }

  return (
    <button
      type={type}
      disabled={isBlocked}
      aria-busy={loading || undefined}
      onPointerEnter={(event) => {
        moveSpot(event, true);
        onPointerEnter?.(event);
      }}
      onPointerLeave={(event) => {
        moveSpot(event, false);
        onPointerLeave?.(event);
      }}
      className={cn(
        baseClasses,
        disabled ? disabledClasses : variantClasses[variant],
        loading && 'cursor-wait opacity-75 shadow-none active:translate-y-0',
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {!isBlocked && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -z-10 rounded-full transition-transform duration-[850ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          style={{
            left: spot.x,
            top: spot.y,
            width: spot.radius * 2,
            height: spot.radius * 2,
            background: spotColors[variant],
            transform: `translate(-50%, -50%) scale(${spot.visible ? 1 : 0})`,
          }}
        />
      )}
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
