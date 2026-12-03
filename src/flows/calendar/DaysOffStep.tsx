import { useState } from 'react';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { TextLink } from '@/components/ui/TextLink';
import { calendarCopy, REASONS } from '@/data/calendarCopy';
import { addDays, dateKey, dayOffOn, workingWindow } from '@/lib/availability';
import type { DayOffReason } from '@/services/availabilityTypes';
import { StepActions, stepRootClass } from '../shared/StepActions';
import { ChipGroup } from '../services/ChipGroup';
import { formatDaysOffRange } from './calendarRules';
import type { HoursStepProps, SubmitChange } from './stepProps';
import { WeekStrip } from './WeekStrip';

const copy = calendarCopy.daysOff;

interface DaysOffStepProps extends HoursStepProps {
  onBack: () => void;
  onSubmit: SubmitChange;
  /** the change being checked, so Back from the clash keeps what was picked */
  initial?: { from: string; to: string; reason: DayOffReason };
}

/** tap the first and last day on the week strip, pick why, then check bookings before saving */
export function DaysOffStep({ person, availability, staff, onBack, onSubmit, initial }: DaysOffStepProps) {
  const today = dateKey(new Date());
  const [weekStart, setWeekStart] = useState(initial && initial.from > today ? initial.from : today);
  const [from, setFrom] = useState<string | null>(initial?.from ?? null);
  const [to, setTo] = useState<string | null>(initial?.to ?? null);
  const [reason, setReason] = useState<DayOffReason>(initial?.reason ?? 'leave');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(false);
  const last = to ?? from;

  // first tap starts the range, second tap ends it; a tap before the start starts again
  function pick(key: string) {
    setError(false);
    if (!from || to || key < from) {
      setFrom(key);
      setTo(null);
    } else {
      setTo(key);
    }
  }

  async function check() {
    if (!from || !last) return;
    setChecking(true);
    setError(false);
    try {
      await onSubmit({ kind: 'days-off', from, to: last, reason });
    } catch {
      setError(true);
      setChecking(false);
    }
  }

  return (
    <div className={stepRootClass}>
      <BackLink label={calendarCopy.day.back} onClick={onBack} />
      <AuthHeading title={copy.title} description={staff ? copy.descriptionOwn : copy.description(person.name)} />

      <div className="flex flex-col max-lg:flex-1 lg:max-w-[620px] lg:rounded-[20px] lg:border lg:border-[#e4e7ec] lg:p-5">
        <WeekStrip
          start={weekStart}
          canGoEarlier={weekStart > today}
          onShift={(weeks) => {
            const next = addDays(weekStart, weeks * 7);
            setWeekStart(next < today ? today : next);
          }}
          label={copy.title}
          onPick={pick}
          dayState={(key) => ({
            selected: key === from || key === last,
            inRange: Boolean(from && last && key > from && key < last),
            muted: !workingWindow(availability, key) || Boolean(dayOffOn(availability.daysOff, key)),
          })}
        />

        <p className="font-head mt-4 min-h-[22px] text-[15px] font-semibold text-[#0b0f19] lg:text-[13.5px]" aria-live="polite">
          {from && last ? formatDaysOffRange(from, last) : <span className="font-body font-normal text-[#5b6475]">{copy.pickFirst}</span>}
        </p>
        {from && !to && <p className="font-body mt-1 text-[13px] text-[#5b6475] lg:text-[12px]">{copy.pickLast}</p>}

        <ChipGroup label={copy.why} options={REASONS} value={reason} onChange={setReason} format={(value) => copy.reasons[value]} className="mt-5" />

        <Callout tone="notice" title={copy.reasonTitle} className="mt-4">
          {copy.reason}
        </Callout>

        {error && (
          <Callout tone="error" live className="mt-4">
            {calendarCopy.errors.checkFailed}
          </Callout>
        )}
        <StepActions className="lg:flex-row lg:items-center lg:gap-6">
          <Button fullWidth className="lg:w-auto lg:min-w-[200px]" loading={checking} disabled={!from} onClick={() => void check()}>
            {copy.check}
          </Button>
          <TextLink onClick={onBack}>{copy.cancel}</TextLink>
        </StepActions>
      </div>
    </div>
  );
}
