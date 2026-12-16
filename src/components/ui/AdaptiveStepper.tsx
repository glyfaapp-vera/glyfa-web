import './stepper.css';
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';
import { GOO_SUPPORTED } from '@/lib/goo';

interface AdaptiveStepperProps {
  value: number;
  onChange: (value: number) => void;
  /** accessible name */
  label: string;
  min?: number;
  max?: number;
  step?: number;
  /** formatted value, shown and read out */
  format?: (value: number) => string;
  /** width of the value pill, px */
  valueWidth?: number;
  /** tap the number to type an exact value */
  editable?: boolean;
  hasError?: boolean;
  /** e.g. while saving */
  disabled?: boolean;
  /** lg is for a page's one main figure */
  size?: 'md' | 'lg';
  className?: string;
}

const SIZES = {
  md: { size: 36, gap: 6, text: 'text-[14px]', icon: 'h-3.5 w-3.5' },
  lg: { size: 60, gap: 8, text: 'text-[34px]', icon: 'h-5 w-5' },
};
/** the liquid that joins the shapes while they melt */
const SURFACE = '#eef0f3';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

// based on beui's adaptive stepper. at a limit the hidden button melts into the value pill
// so the footprint stays the same
export function AdaptiveStepper({
  value,
  onChange,
  label,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  step = 1,
  format = (number) => number.toLocaleString('en-NG'),
  valueWidth = 96,
  editable = false,
  hasError = false,
  disabled = false,
  size = 'md',
  className,
}: AdaptiveStepperProps) {
  const { size: SIZE, gap: GAP, text, icon } = SIZES[size];
  const filterId = `stepper-goo-${useId().replace(/:/g, '')}`;
  const atMin = value <= min;
  const atMax = value >= max;
  const width = SIZE * 2 + GAP * 2 + valueWidth;

  // roll direction and the outgoing number, worked out when the value changes
  const [shown, setShown] = useState({ current: value, previous: null as number | null, up: true });
  if (shown.current !== value) setShown({ current: value, previous: shown.current, up: value > shown.current });

  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');
  const minusRef = useRef<HTMLButtonElement>(null);
  const plusRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // a button that hides at a limit hands keyboard focus to the other one
  useEffect(() => {
    if (atMin && document.activeElement === minusRef.current) plusRef.current?.focus();
    if (atMax && document.activeElement === plusRef.current) minusRef.current?.focus();
  }, [atMin, atMax]);

  useEffect(() => {
    if (typing) inputRef.current?.select();
  }, [typing]);

  const clamp = (next: number) => Math.min(max, Math.max(min, next));

  function commitTyped() {
    const parsed = Number(draft.replace(/[^\d.]/g, ''));
    if (draft.trim() && Number.isFinite(parsed)) onChange(clamp(Math.round(parsed)));
    setTyping(false);
  }

  // positions inside the fixed footprint. a hidden button shrinks into the pill's edge
  const minus: Box = atMin ? { x: SIZE + GAP - 4, y: SIZE / 2, w: 0, h: 0 } : { x: 0, y: 0, w: SIZE, h: SIZE };
  const plus: Box = atMax
    ? { x: SIZE + GAP + valueWidth + 4, y: SIZE / 2, w: 0, h: 0 }
    : { x: SIZE + GAP * 2 + valueWidth, y: 0, w: SIZE, h: SIZE };
  const pill: Box = {
    x: atMin ? 0 : SIZE + GAP,
    y: 0,
    w: valueWidth + (atMin ? SIZE + GAP : 0) + (atMax ? SIZE + GAP : 0),
    h: SIZE,
  };
  const at = (box: Box): CSSProperties => ({ left: box.x, top: box.y, width: box.w, height: box.h });

  return (
    <div role="group" aria-label={label} className={cn('relative shrink-0 transition-opacity', disabled && 'opacity-50', className)} style={{ width, height: SIZE }}>
      {GOO_SUPPORTED && (
        <svg aria-hidden="true" className="absolute h-0 w-0">
          <defs>
            <filter id={filterId} x="-20%" y="-50%" width="140%" height="200%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
              <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" result="goo" />
              <feComposite in="SourceGraphic" in2="goo" operator="atop" />
            </filter>
          </defs>
        </svg>
      )}
      <div aria-hidden="true" className="absolute inset-0" style={GOO_SUPPORTED ? { filter: `url(#${filterId})` } : undefined}>
        {[minus, pill, plus].map((box, index) => (
          <span
            key={index}
            className="stepper-shape absolute rounded-full"
            style={{ ...at(box), background: SURFACE }}
          />
        ))}
      </div>
      {/* outside the goo filter so the joins stay clean */}
      <div aria-hidden="true" className="absolute inset-0">
        {[minus, pill, plus].map((box, index) => (
          <span
            key={index}
            className={cn('stepper-shape stepper-glass absolute rounded-full', index === 1 && hasError && 'outline-2 outline-[#d92d20]')}
            style={{ ...at(box), opacity: box.w === 0 ? 0 : 1 }}
          />
        ))}
      </div>

      <button
        ref={minusRef}
        type="button"
        aria-label={`Decrease ${label.toLowerCase()}`}
        disabled={disabled || atMin}
        aria-hidden={atMin || undefined}
        tabIndex={atMin ? -1 : 0}
        onClick={() => onChange(clamp(value - step))}
        className={cn(
          // yellow tint on hover, like every other hover; the glass and melt underneath stay as they are
          'stepper-shape absolute flex items-center justify-center rounded-full text-[#0b0f19] transition-[opacity,transform,background-color] hover:bg-[#eeff00]/35 active:scale-90',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-1',
          atMin && 'pointer-events-none opacity-0',
        )}
        style={at(atMin ? { ...minus, w: 0, h: 0 } : minus)}
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" className={icon}><path d="M3.5 8h9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
      </button>

      <div className="stepper-shape absolute flex items-center justify-center overflow-hidden" style={at(pill)}>
        {typing ? (
          <input
            ref={inputRef}
            inputMode="numeric"
            aria-label={label}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commitTyped}
            onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
              if (event.key === 'Enter') commitTyped();
              if (event.key === 'Escape') setTyping(false);
            }}
            className={cn('font-head h-full w-full bg-transparent text-center font-semibold text-[#0b0f19] outline-none', text)}
          />
        ) : (
          <button
            type="button"
            disabled={disabled || !editable}
            onClick={() => {
              setDraft(String(value));
              setTyping(true);
            }}
            aria-label={editable ? `${label}: ${format(value)}. Tap to type` : undefined}
            className={cn(
              'font-head relative h-full w-full overflow-hidden rounded-full font-semibold text-[#0b0f19] tabular-nums',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-1',
              text,
              editable ? 'cursor-text' : 'cursor-default',
            )}
          >
            <output aria-live="polite" className="sr-only">
              {format(value)}
            </output>
            {shown.previous !== null && (
              <span
                key={`out-${shown.previous}-${value}`}
                aria-hidden="true"
                className={cn('absolute inset-0 flex items-center justify-center', shown.up ? 'stepper-out-up' : 'stepper-out-down')}
              >
                {format(shown.previous)}
              </span>
            )}
            <span
              key={`in-${value}`}
              aria-hidden="true"
              className={cn(
                'absolute inset-0 flex items-center justify-center',
                shown.previous !== null && (shown.up ? 'stepper-in-up' : 'stepper-in-down'),
              )}
            >
              {format(value)}
            </span>
          </button>
        )}
      </div>

      <button
        ref={plusRef}
        type="button"
        aria-label={`Increase ${label.toLowerCase()}`}
        disabled={disabled || atMax}
        aria-hidden={atMax || undefined}
        tabIndex={atMax ? -1 : 0}
        onClick={() => onChange(clamp(value + step))}
        className={cn(
          // yellow tint on hover, like every other hover; the glass and melt underneath stay as they are
          'stepper-shape absolute flex items-center justify-center rounded-full text-[#0b0f19] transition-[opacity,transform,background-color] hover:bg-[#eeff00]/35 active:scale-90',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-1',
          atMax && 'pointer-events-none opacity-0',
        )}
        style={at(atMax ? { ...plus, w: 0, h: 0 } : plus)}
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" className={icon}><path d="M8 3.5v9M3.5 8h9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
      </button>
    </div>
  );
}
