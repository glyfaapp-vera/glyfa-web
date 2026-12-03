import { useEffect, useState } from 'react';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { Skeleton, SkeletonBox } from '@/components/ui/Skeleton';
import { calendarCopy } from '@/data/calendarCopy';
import { addDays, breaksOn, dateKey, workingWindow } from '@/lib/availability';
import { availabilityApi } from '@/services/availabilityApi';
import { StepActions, stepRootClass } from '../shared/StepActions';
import { formatClock, formatDay, groupTimes } from './calendarRules';
import type { HoursStepProps } from './stepProps';
import { WeekStrip } from './WeekStrip';

const copy = calendarCopy.preview;

/** the open times exactly as the booking page shows them: no breaks, days off or booked times */
export function PreviewStep({ person, availability, onBack }: HoursStepProps & { onBack: () => void }) {
  const today = dateKey(new Date());
  const [weekStart, setWeekStart] = useState(today);
  const [selected, setSelected] = useState(today);
  const [times, setTimes] = useState<string[] | null | 'failed'>(null);

  useEffect(() => {
    let cancelled = false;
    setTimes(null);
    availabilityApi
      .getOpenTimes(person.id, selected)
      .then((result) => !cancelled && setTimes(result))
      .catch(() => !cancelled && setTimes('failed'));
    return () => {
      cancelled = true;
    };
  }, [person.id, selected]);

  const groups = Array.isArray(times) ? groupTimes(times, breaksOn(availability, selected).map((item) => item.start)) : null;

  return (
    <div className={stepRootClass}>
      <BackLink label={calendarCopy.day.back} onClick={onBack} />
      <AuthHeading
        title={copy.title}
        description={
          <>
            <span className="lg:hidden">{copy.description(person.name, formatDay(selected))}</span>
            <span className="hidden lg:inline">{copy.descriptionDesktop(person.name)}</span>
          </>
        }
      />

      <div className="flex flex-col max-lg:flex-1 lg:max-w-[620px] lg:rounded-[20px] lg:border lg:border-[#e4e7ec] lg:p-5">
        <WeekStrip
          start={weekStart}
          canGoEarlier={weekStart > today}
          onShift={(weeks) => {
            const next = addDays(weekStart, weeks * 7);
            const start = next < today ? today : next;
            setWeekStart(start);
            setSelected(start);
          }}
          label={copy.title}
          onPick={setSelected}
          dayState={(key) => ({ selected: key === selected, muted: !workingWindow(availability, key) })}
        />

        <p className="font-head mt-4 text-[13px] font-semibold text-[#0b0f19] max-lg:hidden">{formatDay(selected)}</p>

        <div className="mt-4 min-h-[120px]" aria-live="polite" aria-busy={times === null}>
          {times === null && (
            <Skeleton>
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: 8 }, (_, index) => (
                  <SkeletonBox key={index} className="h-9 w-[62px] rounded-full" />
                ))}
              </div>
            </Skeleton>
          )}
          {times === 'failed' && (
            <Callout tone="error" live>
              {copy.loadFailed}
            </Callout>
          )}
          {groups && groups.morning.length + groups.afternoon.length === 0 && (
            <p className="font-body rounded-[12px] bg-[#f9fafb] px-4 py-6 text-center text-[14px] text-[#5b6475] lg:text-[13px]">{copy.none}</p>
          )}
          {groups && (
            <div className="flex flex-col gap-4 lg:flex-row lg:gap-8">
              <TimeGroup title={copy.morning} times={groups.morning} />
              <TimeGroup title={copy.afternoon} times={groups.afternoon} />
            </div>
          )}
        </div>

        <Callout tone="info" title={copy.hiddenTitle} className="mt-4">
          {copy.hidden}
        </Callout>
        <StepActions className="lg:items-start">
          <Button fullWidth className="lg:w-auto lg:min-w-[200px]" onClick={onBack}>
            {copy.back}
          </Button>
        </StepActions>
      </div>
    </div>
  );
}

function TimeGroup({ title, times }: { title: string; times: string[] }) {
  if (times.length === 0) return null;
  return (
    <section>
      <h2 className="font-head mb-2 text-[14px] font-semibold text-[#0b0f19] lg:text-[12.5px]">{title}</h2>
      <ul className="flex flex-wrap gap-2">
        {times.map((time) => (
          <li key={time} className="font-head rounded-full border-[1.5px] border-[#d0d5dd] bg-white px-3.5 py-1.5 text-[13px] font-semibold text-[#344054]">
            {formatClock(time)}
          </li>
        ))}
      </ul>
    </section>
  );
}
