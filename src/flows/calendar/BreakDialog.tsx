import { useState } from 'react';
import { FeedbackModal } from '@/components/ui/FeedbackModal';
import { TextField } from '@/components/ui/TextField';
import { calendarCopy } from '@/data/calendarCopy';
import { fromMinutes } from '@/lib/availability';
import { cn } from '@/lib/cn';
import type { Break, WeeklyHours } from '@/services/availabilityTypes';
import { WEEKDAYS, type Weekday } from '@/services/businessTypes';
import { StepperRow } from '../services/StepperRow';
import { formatClock, validateBreak, WEEKDAY_LONG, WEEKDAY_SHORT } from './calendarRules';

const copy = calendarCopy.breakDialog;
const LAST_START = 23 * 60 + 30;

interface BreakDialogProps {
  weekly: WeeklyHours;
  /** days ticked to start with: one day from the day editor, every working day otherwise */
  initialDays: Weekday[];
  onAdd: (item: Omit<Break, 'id'>) => void;
  onClose: () => void;
}

// TODO(design): "Add a break" has no screen of its own yet; this follows the day pop-up's look
export function BreakDialog({ weekly, initialDays, onAdd, onClose }: BreakDialogProps) {
  const [label, setLabel] = useState('');
  const [start, setStart] = useState(13 * 60);
  const [end, setEnd] = useState(13 * 60 + 30);
  const [days, setDays] = useState<Weekday[]>(initialDays);
  const draft = { label: label.trim() || copy.defaultLabel, start: fromMinutes(start), end: fromMinutes(end), days };
  const problem = validateBreak(draft, weekly);
  const message = problem === 'ends-before-start' ? copy.endsBefore : problem === 'outside-hours' ? copy.outsideHours : problem === 'no-days' ? copy.noDays : null;

  const toggle = (day: Weekday) => setDays((previous) => (previous.includes(day) ? previous.filter((item) => item !== day) : [...previous, day]));
  const clock = (minutes: number) => formatClock(fromMinutes(minutes));

  return (
    <FeedbackModal
      open
      title={copy.title}
      primaryLabel={copy.save}
      secondaryLabel={copy.cancel}
      primaryDisabled={Boolean(problem)}
      onPrimary={() => onAdd(draft)}
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        <TextField label={copy.label} placeholder={copy.labelPlaceholder} value={label} maxLength={30} onChange={(event) => setLabel(event.target.value)} />
        <StepperRow label={copy.starts} value={start} min={0} max={LAST_START} step={15} format={clock} valueWidth={72} onChange={setStart} />
        <StepperRow label={copy.ends} value={end} min={15} max={LAST_START} step={15} format={clock} valueWidth={72} hasError={problem === 'ends-before-start'} onChange={setEnd} />

        <fieldset>
          <legend className="font-head mb-2 text-[15px] font-semibold text-[#0b0f19] lg:text-[13px]">{copy.days}</legend>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS.map((day) => {
              const on = days.includes(day);
              const closed = !weekly[day].open;
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={on}
                  aria-label={WEEKDAY_LONG[day]}
                  disabled={closed && !on}
                  onClick={() => toggle(day)}
                  className={cn(
                    'font-head h-9 min-w-11 rounded-full border-[1.5px] px-2.5 text-[12.5px] font-semibold transition active:scale-95',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40',
                    on ? 'border-[#0b0f19] bg-[#eeff00] text-[#0b0f19]' : 'border-[#d0d5dd] bg-white text-[#344054] hover:border-[#0b0f19]',
                  )}
                >
                  {WEEKDAY_SHORT[day]}
                </button>
              );
            })}
          </div>
        </fieldset>

        {message && (
          <p role="alert" className="font-body text-[13px] text-[#d92d20]">
            {message}
          </p>
        )}
      </div>
    </FeedbackModal>
  );
}

