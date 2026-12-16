import { CHIP_GOO, GooeyPill } from '@/components/ui/GooeyPill';
import { calendarCopy } from '@/data/calendarCopy';
import { parseDateKey, weekFrom } from '@/lib/availability';
import { cn } from '@/lib/cn';
import { formatDay, formatWeekLabel } from './calendarRules';

const copy = calendarCopy.calendar;

export interface DayState {
  selected?: boolean;
  /** days between the ends of a range */
  inRange?: boolean;
  /** closed or off */
  muted?: boolean;
  dot?: boolean;
  disabled?: boolean;
}

interface WeekStripProps {
  /** "YYYY-MM-DD" */
  start: string;
  canGoEarlier: boolean;
  onShift: (weeks: number) => void;
  dayState: (key: string) => DayState;
  onPick: (key: string) => void;
  label: string;
  /** Earlier / week / Later above the days. off where the page puts them elsewhere */
  showNav?: boolean;
  className?: string;
}

const weekdayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });

// the design's Cal/Day: default, selected, range and off (struck through)
export function WeekStrip({ start, canGoEarlier, onShift, dayState, onPick, label, showNav = true, className }: WeekStripProps) {
  const days = weekFrom(start);
  const picked = days.filter((key) => dayState(key).selected);
  // a range has two ends, so nothing slides between them
  const sliding = picked.length === 1 ? picked[0]! : null;

  return (
    <div className={className}>
      {showNav && <WeekNav start={start} canGoEarlier={canGoEarlier} onShift={onShift} className="mb-2.5" />}

      <div role="group" aria-label={label} className="relative flex justify-between gap-1">
        <GooeyPill activeKey={sliding} {...CHIP_GOO} radius={14} />
        {days.map((key) => {
          const state = dayState(key);
          const date = parseDateKey(key);
          const off = Boolean(state.muted && !state.selected && !state.inRange);
          const extra = [state.dot ? copy.hasBookings : null, state.muted ? copy.notWorking : null].filter(Boolean).join(', ');
          return (
            <button
              key={key}
              type="button"
              disabled={state.disabled}
              aria-pressed={Boolean(state.selected)}
              data-goo-active={key === sliding}
              aria-label={extra ? `${formatDay(key)}, ${extra}` : formatDay(key)}
              onClick={() => onPick(key)}
              className={cn(
                'group h-[62px] w-10 shrink-0 rounded-[14px] transition-colors duration-200',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2',
                state.selected && key !== sliding
                  ? 'border-2 border-[#0b0f19] bg-[#eeff00]'
                  : state.inRange
                    ? 'border-[1.5px] border-transparent bg-[#f9ffb3]'
                    : state.muted
                      ? 'bg-[#edf1f6]'
                      : 'border-[1.5px] border-[#dce2eb] bg-white hover:border-[#0b0f19]',
                state.disabled && 'cursor-not-allowed opacity-40 hover:border-[#dce2eb]',
              )}
            >
              <span className="relative z-[2] flex flex-col items-center justify-center gap-0.5 transition-transform group-active:scale-95 motion-reduce:group-active:scale-100">
                <span className={cn('font-body text-[11px] font-semibold leading-none', off ? 'text-[#4c5b73]' : 'text-[#0b0f19]')}>
                  {weekdayFormat.format(date)}
                </span>
                <span className={cn('font-head text-[17px] font-semibold leading-tight', off ? 'text-[#4c5b73] line-through' : 'text-[#0b0f19]')}>
                  {date.getDate()}
                </span>
                {state.dot && <span aria-hidden="true" className={cn('h-[5px] w-[5px] rounded-full', off ? 'bg-[#4c5b73]' : 'bg-[#0b0f19]')} />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Earlier · 17 – 23 Nov · Later. the calendar puts it beside the people chips on desktop */
export function WeekNav({ start, canGoEarlier, onShift, className }: Pick<WeekStripProps, 'start' | 'canGoEarlier' | 'onShift' | 'className'>) {
  const days = weekFrom(start);
  return (
    <div className={cn('flex items-center justify-between gap-6', className)}>
      <ShiftButton text={copy.earlier} label={copy.earlierLabel} disabled={!canGoEarlier} onClick={() => onShift(-1)} />
      <p className="font-head text-[13px] font-semibold text-[#0b0f19]" aria-live="polite">
        {formatWeekLabel(days[0]!, days[6]!)}
      </p>
      <ShiftButton text={copy.later} label={copy.laterLabel} onClick={() => onShift(1)} />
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
