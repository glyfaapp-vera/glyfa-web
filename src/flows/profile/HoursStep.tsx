import { useState, type FormEvent } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { FeedbackModal } from '@/components/ui/FeedbackModal';
import { GooeySelect } from '@/components/ui/GooeySelect';
import { Switch } from '@/components/ui/Switch';
import { TextField } from '@/components/ui/TextField';
import { businessCopy } from '@/data/businessCopy';
import { cn } from '@/lib/cn';
import { WEEKDAYS, type DayHours, type OpeningHours, type Weekday } from '@/services/businessTypes';
import {
  DEFAULT_HOURS,
  formatDayRange,
  isClockTime,
  TIME_OPTIONS,
  validateDayHours,
  WEEKDAY_LONG,
  WEEKDAY_SHORT,
} from './profileRules';
import { StepActions, stepRootClass } from '../shared/StepActions';

const copy = businessCopy.hours;

interface HoursStepProps {
  initialValue: OpeningHours | null;
  onSave: (hours: OpeningHours) => void;
}

export function HoursStep({ initialValue, onSave }: HoursStepProps) {
  const [hours, setHours] = useState<OpeningHours>(initialValue ?? DEFAULT_HOURS);
  const [editing, setEditing] = useState<Weekday | null>(null);

  const setDay = (day: Weekday, value: DayHours) => setHours((previous) => ({ ...previous, [day]: value }));

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave(hours);
  }

  return (
    <form noValidate onSubmit={handleSubmit} className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} mobileDescription={copy.descriptionMobile} />

      <ul className="flex flex-col gap-2.5">
        {WEEKDAYS.map((day) => {
          const value = hours[day];
          return (
            <li
              key={day}
              className="flex items-center gap-3 rounded-[12px] border border-[#e4e7ec] bg-white pr-[15px] transition hover:border-[#0b0f19] lg:pr-3.5"
            >
              <button
                type="button"
                onClick={() => setEditing(day)}
                aria-label={copy.editDay(WEEKDAY_LONG[day])}
                className="flex min-w-0 flex-1 items-center gap-4 rounded-[12px] py-3 pl-[15px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] lg:pl-3.5"
              >
                <span className="font-head w-9 text-[15px] font-semibold text-[#0b0f19] lg:text-[13.5px]">
                  {WEEKDAY_SHORT[day]}
                </span>
                <span
                  className={cn(
                    'font-body text-[15px] lg:text-[13.5px]',
                    value.open ? 'text-[#101828]' : 'text-[#5b6475]',
                  )}
                >
                  {formatDayRange(value)}
                </span>
              </button>
              <Switch
                checked={value.open}
                label={copy.openToggle(WEEKDAY_LONG[day])}
                onChange={(open) => setDay(day, { ...value, open })}
              />
            </li>
          );
        })}
      </ul>

      <StepActions>
        <Button type="submit" fullWidth>
          {copy.submit}
        </Button>
      </StepActions>

      {editing && (
        <DayDialog
          key={editing}
          day={editing}
          initialValue={hours[editing]}
          onSave={(value) => {
            setDay(editing, value);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </form>
  );
}

interface DayDialogProps {
  day: Weekday;
  initialValue: DayHours;
  onSave: (value: DayHours) => void;
  onClose: () => void;
}

function DayDialog({ day, initialValue, onSave, onClose }: DayDialogProps) {
  const [value, setValue] = useState<DayHours>(initialValue);
  const problem = validateDayHours(value);
  const dayName = WEEKDAY_LONG[day];

  return (
    <FeedbackModal
      open
      title={dayName}
      primaryLabel={copy.saveDay(dayName)}
      secondaryLabel={businessCopy.cancel}
      // design: Save stays disabled until both times are valid
      primaryDisabled={Boolean(problem)}
      onPrimary={() => onSave(value)}
      onClose={onClose}
      // desktop: let the time dropdown hang below the card instead of scrolling inside it
      className="lg:overflow-visible"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="font-body text-[14px] font-medium text-[#0b0f19]">{copy.openToggle(dayName)}</span>
        <Switch
          checked={value.open}
          label={copy.openToggle(dayName)}
          onChange={(open) => setValue((previous) => ({ ...previous, open }))}
        />
      </div>

      {value.open && (
        // design: stacked on phones, side by side on desktop. the message sits under Closes
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-3">
          <TimeField
            label={copy.opens}
            value={value.opens}
            error={timeError(value.opens)}
            onChange={(opens) => setValue((previous) => ({ ...previous, opens }))}
          />
          <TimeField
            label={copy.closes}
            value={value.closes}
            error={timeError(value.closes) ?? (problem === 'closes-before-opens' ? copy.errors.closesBeforeOpens : null)}
            onChange={(closes) => setValue((previous) => ({ ...previous, closes }))}
          />
        </div>
      )}
    </FeedbackModal>
  );
}

function timeError(time: string): string | null {
  if (!time) return copy.errors.missing;
  if (!isClockTime(time)) return copy.errors.notATime;
  return null;
}

interface TimeFieldProps {
  label: string;
  value: string;
  error: string | null;
  onChange: (value: string) => void;
}

/**
 * Desktop: our gooey dropdown, every half hour, type to filter. The browser's own time
 * picker there is a plain grey list that doesn't match the app.
 * Phones: the native time wheel, which is easier to use than a long list in a bottom sheet
 * and has no popover to style.
 */
function TimeField({ label, value, error, onChange }: TimeFieldProps) {
  return (
    <>
      <TextField
        className="lg:hidden"
        type="time"
        label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        hasError={Boolean(error)}
        helperText={error ?? undefined}
      />
      <GooeySelect
        className="hidden lg:block"
        label={label}
        options={TIME_OPTIONS}
        value={value}
        onChange={onChange}
        placeholder="09:00"
        hasError={Boolean(error)}
        helperText={error ?? undefined}
        emptyText="No match. Pick a time from the list."
      />
    </>
  );
}
