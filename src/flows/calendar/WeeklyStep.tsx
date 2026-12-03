import { useEffect, useRef, useState } from 'react';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ListRow, PillButton } from '@/components/ui/ListRow';
import { Switch } from '@/components/ui/Switch';
import { TextLink } from '@/components/ui/TextLink';
import { calendarCopy } from '@/data/calendarCopy';
import { fromMinutes, toMinutes } from '@/lib/availability';
import { cn } from '@/lib/cn';
import type { Break, WeeklyHours, WorkDay } from '@/services/availabilityTypes';
import { WEEKDAYS, type Weekday } from '@/services/businessTypes';
import { StepActions, stepRootClass } from '../shared/StepActions';
import { StepperRow } from '../services/StepperRow';
import { BreakDialog } from './BreakDialog';
import { formatClock, formatDays, formatRange, formatWorkDay, validateWorkDay, WEEKDAY_LONG, WEEKDAY_SHORT } from './calendarRules';
import type { HoursStepProps, SubmitChange } from './stepProps';

const copy = calendarCopy.weekly;
const dayCopy = calendarCopy.day;
const breaksCopy = calendarCopy.breaks;

interface WeeklyStepProps extends HoursStepProps {
  onBack: () => void;
  onSubmit: SubmitChange;
}

const newBreakId = () => `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
const openDays = (weekly: WeeklyHours) => WEEKDAYS.filter((day) => weekly[day].open);

/** owner only: each day on or off with one time range, the same rows as the business profile hours */
export function WeeklyStep({ person, availability, onBack, onSubmit }: WeeklyStepProps) {
  const [weekly, setWeekly] = useState<WeeklyHours>(availability.weekly);
  const [breaks, setBreaks] = useState<Break[]>(availability.breaks);
  const [editing, setEditing] = useState<Weekday | null>(null);
  const [addingBreak, setAddingBreak] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  async function save() {
    setSaving(true);
    setError(false);
    try {
      await onSubmit({ kind: 'weekly', weekly, breaks });
    } catch {
      setError(true);
      setSaving(false);
    }
  }

  return (
    <div className={stepRootClass}>
      <BackLink label={dayCopy.back} onClick={onBack} />
      <AuthHeading title={copy.title} description={copy.description(person.name)} />

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_260px] lg:items-start lg:gap-5">
        <div className="lg:rounded-[20px] lg:border lg:border-[#e4e7ec] lg:p-4">
          <ul className="flex flex-col gap-2.5">
            {WEEKDAYS.map((day) => {
              const value = weekly[day];
              return (
                <li key={day} className="flex items-center gap-3 rounded-[12px] border border-[#e4e7ec] bg-white pr-[15px] transition hover:border-[#0b0f19] lg:pr-3.5">
                  <button
                    type="button"
                    onClick={() => setEditing(day)}
                    aria-label={copy.editDay(WEEKDAY_LONG[day])}
                    className="flex min-w-0 flex-1 items-center gap-4 rounded-[12px] py-3 pl-[15px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] lg:pl-3.5"
                  >
                    <span className="font-head w-9 text-[15px] font-semibold text-[#0b0f19] lg:text-[13.5px]">{WEEKDAY_SHORT[day]}</span>
                    <span className={cn('font-body text-[15px] lg:text-[13.5px]', value.open ? 'text-[#101828]' : 'text-[#5b6475]')}>{formatWorkDay(value)}</span>
                  </button>
                  <Switch checked={value.open} label={copy.openToggle(WEEKDAY_LONG[day])} onChange={(open) => setWeekly((previous) => ({ ...previous, [day]: { ...value, open } }))} />
                </li>
              );
            })}
          </ul>
        </div>

        {/* desktop: breaks beside the week, like the design. phones reach them from Hours and days off */}
        <aside className="hidden flex-col gap-2.5 rounded-[20px] border border-[#e4e7ec] p-4 lg:flex">
          <h2 className="font-head text-[13px] font-semibold text-[#0b0f19]">{copy.breaksTitle}</h2>
          {breaks.length === 0 && <p className="font-body text-[12px] text-[#5b6475]">{breaksCopy.empty}</p>}
          {breaks.map((item) => (
            <ListRow key={item.id} title={item.label} description={breaksCopy.detail(formatRange(item.start, item.end), formatDays(item.days))} />
          ))}
          <Button variant="outline" fullWidth onClick={() => setAddingBreak(true)}>
            {breaksCopy.add}
          </Button>
        </aside>
      </div>

      {error && (
        <Callout tone="error" live className="mt-4">
          {calendarCopy.errors.saveFailed}
        </Callout>
      )}

      <StepActions className="lg:max-w-[calc(100%-280px)]">
        <Button fullWidth loading={saving} onClick={() => void save()}>
          {copy.submit}
        </Button>
      </StepActions>

      {editing && (
        <DayEditor
          key={editing}
          day={editing}
          personName={person.name}
          weekly={weekly}
          value={weekly[editing]}
          breaks={breaks}
          onSave={(value, nextBreaks) => {
            setWeekly((previous) => ({ ...previous, [editing]: value }));
            setBreaks(nextBreaks);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}

      {addingBreak && (
        <BreakDialog
          weekly={weekly}
          initialDays={openDays(weekly)}
          onAdd={(item) => {
            setBreaks((previous) => [...previous, { ...item, id: newBreakId() }]);
            setAddingBreak(false);
          }}
          onClose={() => setAddingBreak(false)}
        />
      )}
    </div>
  );
}

interface DayEditorProps {
  day: Weekday;
  personName: string;
  weekly: WeeklyHours;
  value: WorkDay;
  breaks: Break[];
  onSave: (value: WorkDay, breaks: Break[]) => void;
  onClose: () => void;
}

const LAST = 23 * 60 + 30;

/**
 * one day's hours and breaks. phones: a full screen pushed over the week (design). desktop: a
 * panel from the right edge. a native <dialog>, so focus stays inside and Escape closes it.
 * nothing is saved until "Save Tuesday"; even then only into the week, which "Save hours" sends
 */
function DayEditor({ day, personName, weekly, value: initialValue, breaks: initialBreaks, onSave, onClose }: DayEditorProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState(initialValue);
  const [breaks, setBreaks] = useState(initialBreaks);
  const [addingBreak, setAddingBreak] = useState(false);
  const problem = validateWorkDay(value);
  const dayName = WEEKDAY_LONG[day];
  const dayBreaks = breaks.filter((item) => item.days.includes(day)).sort((a, b) => a.start.localeCompare(b.start));
  const clock = (minutes: number) => formatClock(fromMinutes(minutes));

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const removeFromDay = (id: string) =>
    setBreaks((previous) =>
      previous.flatMap((item) => {
        if (item.id !== id) return [item];
        const days = item.days.filter((other) => other !== day);
        return days.length ? [{ ...item, days }] : [];
      }),
    );

  return (
    <dialog
      ref={dialogRef}
      aria-label={dayName}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={cn(
        'm-0 h-dvh max-h-none w-full max-w-none border-0 bg-white p-0 motion-safe:animate-push',
        'backdrop:bg-[#0b0f19]/40 motion-safe:backdrop:animate-backdrop-in',
        'lg:ml-auto lg:w-[400px] lg:border-l lg:border-[#e4e7ec] lg:shadow-[-12px_0_32px_rgba(16,24,40,0.12)] motion-safe:lg:animate-drawer',
      )}
    >
      <div className="flex min-h-full flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] lg:px-6 lg:pt-6">
        <BackLink label={dayCopy.back} onClick={onClose} className="lg:hidden" />
        <BackLink label={dayCopy.close} onClick={onClose} className="max-lg:hidden" />

        <h2 className="font-head text-[24px] font-semibold text-[#0b0f19] lg:text-[22px] lg:font-bold">{dayName}</h2>
        <p className="font-body mt-1 mb-5 text-[15px] text-[#5b6475] lg:text-[13px]">{dayCopy.description(personName, dayName)}</p>

        <div className="flex items-center gap-3 rounded-[12px] border border-[#e4e7ec] px-[15px] py-3 lg:px-3.5">
          <span className="font-head w-9 text-[15px] font-semibold text-[#0b0f19] lg:text-[13.5px]">{WEEKDAY_SHORT[day]}</span>
          <span className={cn('font-body flex-1 text-[15px] lg:text-[13.5px]', value.open ? 'text-[#101828]' : 'text-[#5b6475]')}>{formatWorkDay(value)}</span>
          <Switch checked={value.open} label={copy.openToggle(dayName)} onChange={(open) => setValue((previous) => ({ ...previous, open }))} />
        </div>

        {value.open && (
          <>
            <div className="mt-5 flex flex-col gap-3">
              <StepperRow
                label={dayCopy.starts}
                value={toMinutes(value.start)}
                min={0}
                max={LAST}
                step={30}
                format={clock}
                valueWidth={72}
                onChange={(minutes) => setValue((previous) => ({ ...previous, start: fromMinutes(minutes) }))}
              />
              <StepperRow
                label={dayCopy.ends}
                value={toMinutes(value.end)}
                min={30}
                max={LAST}
                step={30}
                format={clock}
                valueWidth={72}
                hasError={Boolean(problem)}
                onChange={(minutes) => setValue((previous) => ({ ...previous, end: fromMinutes(minutes) }))}
              />
            </div>

            <h3 className="font-head mt-6 mb-2.5 text-[15px] font-semibold text-[#0b0f19] lg:text-[13px]">{dayCopy.breaks}</h3>
            <ul className="flex flex-col gap-2.5">
              {dayBreaks.length === 0 && <li className="font-body text-[13px] text-[#5b6475]">{dayCopy.noBreaks}</li>}
              {dayBreaks.map((item) => (
                <li key={item.id}>
                  <ListRow
                    title={item.label}
                    description={formatRange(item.start, item.end)}
                    trailing={
                      <PillButton aria-label={dayCopy.removeBreak(item.label)} onClick={() => removeFromDay(item.id)}>
                        {dayCopy.remove}
                      </PillButton>
                    }
                  />
                </li>
              ))}
            </ul>
            <Button variant="outline" fullWidth className="mt-2.5" onClick={() => setAddingBreak(true)}>
              {dayCopy.addBreak}
            </Button>
          </>
        )}

        {problem && (
          <Callout tone="error" title={dayCopy.endsBeforeTitle} live className="mt-5">
            {dayCopy.endsBefore(formatClock(value.start))}
          </Callout>
        )}

        <div className="mt-auto flex flex-col gap-4 pt-8">
          <Button fullWidth disabled={Boolean(problem)} onClick={() => onSave(value, breaks)}>
            {dayCopy.save(dayName)}
          </Button>
          <TextLink onClick={onClose}>{dayCopy.cancel}</TextLink>
        </div>
      </div>

      {addingBreak && (
        <BreakDialog
          weekly={{ ...weekly, [day]: value }}
          initialDays={[day]}
          onAdd={(item) => {
            setBreaks((previous) => [...previous, { ...item, id: newBreakId() }]);
            setAddingBreak(false);
          }}
          onClose={() => setAddingBreak(false)}
        />
      )}
    </dialog>
  );
}
