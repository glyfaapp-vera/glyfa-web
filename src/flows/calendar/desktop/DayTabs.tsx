import { calendarCopy } from '@/data/calendarCopy';
import { CHIP_GOO, gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { parseDateKey } from '@/lib/availability';
import { cn } from '@/lib/cn';
import { formatDay } from '../calendarRules';

const copy = calendarCopy.calendar;
const dayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric' });

interface DayTabsProps {
  days: string[];
  selected: string;
  onPick: (key: string) => void;
  /** closed or nobody working */
  muted: (key: string) => boolean;
  /** has visits */
  busy: (key: string) => boolean;
}

// "Tue 17 •", one per day of the week shown
export function DayTabs({ days, selected, onPick, muted, busy }: DayTabsProps) {
  return (
    <div role="group" aria-label={copy.title} className="relative flex flex-wrap gap-1.5">
      <GooeyPill activeKey={days.includes(selected) ? selected : null} {...CHIP_GOO} radius={12} />
      {days.map((key) => {
        const active = key === selected;
        const extra = [busy(key) ? copy.hasBookings : null, muted(key) ? copy.notWorking : null].filter(Boolean).join(', ');
        return (
          <button
            key={key}
            type="button"
            aria-pressed={active}
            data-goo-active={active}
            aria-label={extra ? `${formatDay(key)}, ${extra}` : formatDay(key)}
            onClick={() => onPick(key)}
            className={cn(
              'group font-body flex h-[35px] items-center rounded-[12px] border border-[#dce2eb] bg-white px-[13px] text-[13px] font-semibold transition-colors hover:border-[#070b19]',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2',
              !active && muted(key) ? 'text-[#4c5b73]' : 'text-[#070b19]',
            )}
          >
            <span className={cn(gooeyLabel, 'gap-1.5')}>
              {dayFormat.format(parseDateKey(key)).replace(',', '')}
              {busy(key) && <span aria-hidden="true" className="h-[5px] w-[5px] rounded-full bg-[#070b19]" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
