import { calendarCopy } from '@/data/calendarCopy';
import { CHIP_GOO, gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { cn } from '@/lib/cn';
import type { TeamPerson } from '@/services/availabilityTypes';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import type { CalendarView } from './useCalendar';
import arrowLeft from '@/assets/icons/arrow-left.svg';
import arrowRight from '@/assets/icons/arrow-right.svg';

const copy = calendarCopy.visitCalendar;

// M-14's toolbar. `wide` is the desktop size

export function PeopleChips({ people, value, onChange, className }: { people: TeamPerson[]; value: string | null; onChange: (id: string | null) => void; className?: string }) {
  const options = [{ id: null, name: calendarCopy.calendar.everyone }, ...people];
  return (
    <div role="group" aria-label={calendarCopy.calendar.whose} className={cn('relative flex gap-2', className)}>
      <GooeyPill activeKey={value} {...CHIP_GOO} />
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id ?? 'everyone'}
            type="button"
            aria-pressed={active}
            data-goo-active={active}
            onClick={() => onChange(option.id)}
            className={cn(
              'group font-body h-10 shrink-0 whitespace-nowrap rounded-full border-[1.5px] border-[#dce2eb] bg-white px-4 text-[14px] font-semibold text-[#070b19] transition-colors hover:border-[#070b19]',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2',
            )}
          >
            <span className={gooeyLabel}>{option.name}</span>
          </button>
        );
      })}
    </div>
  );
}

export function ViewSwitch({ value, onChange, wide = false }: { value: CalendarView; onChange: (value: CalendarView) => void; wide?: boolean }) {
  return (
    <div role="group" aria-label={copy.dayOrWeek} className="relative flex shrink-0 gap-0.5 rounded-full border border-[#dce2eb] bg-white p-[3px]">
      <GooeyPill activeKey={value} fill="bg-[#070b19]" />
      {(['day', 'week'] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          data-goo-active={value === option}
          onClick={() => onChange(option)}
          className={cn(
            'group font-body rounded-full px-4 text-[13px] font-semibold transition-colors duration-300',
            wide ? 'h-[30px]' : 'py-1.5',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-1',
            value === option ? 'text-white' : 'text-[#4c5b73] hover:text-[#070b19]',
          )}
        >
          <span className={gooeyLabel}>{option === 'day' ? copy.day : copy.week}</span>
        </button>
      ))}
    </div>
  );
}

interface WeekArrowsProps {
  /** "17 – 23 Nov" */
  label: string;
  canGoEarlier: boolean;
  onShift: (weeks: number) => void;
  wide?: boolean;
}

export function WeekArrows({ label, canGoEarlier, onShift, wide = false }: WeekArrowsProps) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <RoundButton icon={arrowLeft} label={copy.earlierLabel} disabled={!canGoEarlier} onClick={() => onShift(-1)} wide={wide} />
      <p className={cn('font-body whitespace-nowrap font-semibold text-[#070b19]', wide ? 'text-[15px]' : 'text-[14px]')} aria-live="polite">
        {label}
      </p>
      <RoundButton icon={arrowRight} label={copy.laterLabel} onClick={() => onShift(1)} wide={wide} />
    </div>
  );
}

export function RoundButton({ icon, label, disabled, onClick, wide = true, className }: { icon: string; label: string; disabled?: boolean; onClick?: () => void; wide?: boolean; className?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full border border-[#dce2eb] bg-white transition active:scale-95 motion-reduce:active:scale-100',
        'hover:border-[#070b19] hover:bg-[#fdffe3] disabled:pointer-events-none disabled:opacity-40',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-1',
        wide ? 'h-9 w-9' : 'h-8 w-8',
        className,
      )}
    >
      <img src={icon} alt="" aria-hidden="true" className="h-[45%] w-[45%]" />
    </button>
  );
}

// changing day is usually instant; the skeleton only shows when the day is slow to load
export function DayLoading() {
  const { showSkeleton } = useSkeletonTiming(true);
  return showSkeleton ? <ListRowsSkeleton rows={3} /> : null;
}
