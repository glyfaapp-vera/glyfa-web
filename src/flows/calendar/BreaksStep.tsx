import { useState } from 'react';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ListRow, PillButton } from '@/components/ui/ListRow';
import { calendarCopy } from '@/data/calendarCopy';
import type { Break } from '@/services/availabilityTypes';
import { WEEKDAYS } from '@/services/businessTypes';
import { StepActions, stepRootClass } from '../shared/StepActions';
import { BreakDialog } from './BreakDialog';
import { formatDays, formatRange } from './calendarRules';
import type { HoursStepProps, SubmitChange } from './stepProps';

const copy = calendarCopy.breaks;

interface BreaksStepProps extends HoursStepProps {
  onBack: () => void;
  onSubmit: SubmitChange;
}

// TODO(design): breaks on their own screen aren't designed; staff need it ("your breaks"), and
// phones have no room for the weekly screen's desktop breaks panel. built from the same rows
export function BreaksStep({ availability, onBack, onSubmit }: BreaksStepProps) {
  const [breaks, setBreaks] = useState<Break[]>(availability.breaks);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const changed = JSON.stringify(breaks) !== JSON.stringify(availability.breaks);

  async function save() {
    setSaving(true);
    setError(false);
    try {
      await onSubmit({ kind: 'breaks', breaks });
    } catch {
      setError(true);
      setSaving(false);
    }
  }

  return (
    <div className={stepRootClass}>
      <BackLink label={calendarCopy.day.back} onClick={onBack} />
      <AuthHeading title={copy.title} description={copy.description} />

      <div className="lg:max-w-[560px] lg:rounded-[20px] lg:border lg:border-[#e4e7ec] lg:p-4">
        <ul className="flex flex-col gap-2.5">
          {breaks.length === 0 && <li className="font-body text-[14px] text-[#5b6475] lg:text-[13px]">{copy.empty}</li>}
          {breaks.map((item) => (
            <li key={item.id}>
              <ListRow
                title={item.label}
                description={copy.detail(formatRange(item.start, item.end), formatDays(item.days))}
                trailing={
                  <PillButton aria-label={copy.removeLabel(item.label)} onClick={() => setBreaks((previous) => previous.filter((other) => other.id !== item.id))}>
                    {copy.remove}
                  </PillButton>
                }
              />
            </li>
          ))}
        </ul>
        <Button variant="outline" fullWidth className="mt-2.5" onClick={() => setAdding(true)}>
          {copy.add}
        </Button>
      </div>

      {error && (
        <Callout tone="error" live className="mt-4 lg:max-w-[560px]">
          {calendarCopy.errors.saveFailed}
        </Callout>
      )}

      <StepActions className="lg:max-w-[560px]">
        <Button fullWidth loading={saving} disabled={!changed} onClick={() => void save()}>
          {copy.submit}
        </Button>
      </StepActions>

      {adding && (
        <BreakDialog
          weekly={availability.weekly}
          initialDays={WEEKDAYS.filter((day) => availability.weekly[day].open)}
          onAdd={(item) => {
            setBreaks((previous) => [...previous, { ...item, id: `new-${Date.now()}` }]);
            setAdding(false);
          }}
          onClose={() => setAdding(false)}
        />
      )}
    </div>
  );
}
