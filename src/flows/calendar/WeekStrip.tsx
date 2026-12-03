import { calendarCopy } from '@/data/calendarCopy';
import { parseDateKey, weekFrom } from '@/lib/availability';
import { cn } from '@/lib/cn';
import { formatDay, formatWeekLabel } from './calendarRules';

const copy = calendarCopy.calendar;

export interface DayState {
  /** yellow, like the picked day in the design */
  selected?: boolean;
  /** pale yellow between the first and last day of a range */
  inRange?: boolean;
  /** grey: closed or off */
  muted?: boolean;
  /** has bookings */
  dot?: boolean;
  disabled?: boolean;
}

interface WeekStripProps {
  /** first day shown, "YYYY-MM-DD" */
  start: string;
  canGoEarlier: boolean;
  onShift: (weeks: number) => void;
  dayState: (key: string) => DayState;
  onPick: (key: string) => void;
  /** accessible name for the row of days */
  label: string;
  className?: string;
}

const weekdayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });

/** "Earlier  17 – 23 Nov  Later" over seven day pills, shared by Calendar, Add days off and the customer preview */
export function WeekStrip({ start, canGoEarlier, onShift, dayState, onPick, label, className }: WeekStripProps) {
  const days = weekFrom(start);

  return (
    <div className={className}>
      <div className="mb-2.5 flex items-center justify-between">
        <ShiftButton text={copy.earlier} label={copy.earlierLabel} disabled={!canGoEarlier} onClick={() => onShift(-1)} />
        <p className="font-head text-[13px] font-semibold text-[#0b0f19]" aria-live="polite">
          {formatWeekLabel(days[0]!, days[6]!)}
        </p>
        <ShiftButton text={copy.later} label={copy.laterLabel} onClick={() => onShift(1)} />
      </div>

      <div role="group" aria-label={label} className="grid grid-cols-7 gap-1.5 lg:gap-2">
        {days.map((key) => {
          const state = dayState(key);
          const date = parseDateKey(key);
          const extra = [state.dot ? copy.hasBookings : null, state.muted ? copy.notWorking : null].filter(Boolean).join(', ');
          return (
            <button
              key={key}
              type="button"
              disabled={state.disabled}
              aria-pressed={Boolean(state.selected)}
              aria-label={extra ? `${formatDay(key)}, ${extra}` : formatDay(key)}
              onClick={() => onPick(key)}
              className={cn(
                'relative flex h-[54px] flex-col items-center justify-center rounded-[10px] border-[1.5px] transition duration-200 active:scale-95 lg:h-[58px]',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2',
                state.selected
                  ? 'border-[#0b0f19] bg-[#eeff00] shadow-[0_2px_0_#0b0f19]'
                  : state.inRange
                    ? 'border-transparent bg-[#f9ffb3]'
                    : state.muted
                      ? 'border-transparent bg-[#f2f4f7]'
                      : 'border-[#e4e7ec] bg-white hover:border-[#0b0f19]',
                state.disabled && 'cursor-not-allowed opacity-40 hover:border-[#e4e7ec]',
              )}
            >
              <span className={cn('font-body text-[10px] leading-none', state.muted && !state.selected ? 'text-[#98a2b3]' : 'text-[#5b6475]')}>
                {weekdayFormat.format(date)}
              </span>
              <span
                className={cn(
                  'font-head mt-1 text-[15px] font-semibold leading-none',
                  state.muted && !state.selected && !state.inRange ? 'text-[#98a2b3]' : 'text-[#0b0f19]',
                )}
              >
                {date.getDate()}
              </span>
              {state.dot && <span aria-hidden="true" className="absolute bottom-1.5 h-1 w-1 rounded-full bg-[#0b0f19]" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ShiftButton({ text, label, disabled, onClick }: { text: string; label: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="font-body rounded px-1 text-[12.5px] text-[#5b6475] transition hover:text-[#0b0f19] disabled:cursor-default disabled:text-[#c0c6d0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19]"
    >
      {text}
    </button>
  );
}
