import { useState } from 'react';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ListRow, Pill } from '@/components/ui/ListRow';
import { TextLink } from '@/components/ui/TextLink';
import { calendarCopy } from '@/data/calendarCopy';
import { dateKey } from '@/lib/availability';
import type { ClashChoice } from '@/services/availabilityTypes';
import { StepActions, stepRootClass } from '../shared/StepActions';
import { formatDay, formatDaySpan, formatShortTime } from './calendarRules';
import type { PendingChange } from './HoursFlow';

const copy = calendarCopy.clash;

interface ClashStepProps {
  pending: PendingChange;
  onBack: () => void;
  onResolve: (choice: ClashChoice) => Promise<void>;
  onCancel: () => void;
}

// shown before anything is saved (M-16): the change only applies once a choice is made
export function ClashStep({ pending, onBack, onResolve, onCancel }: ClashStepProps) {
  const [busy, setBusy] = useState<ClashChoice | null>(null);
  const [error, setError] = useState(false);
  const { change, clashes } = pending;

  async function choose(choice: ClashChoice) {
    setBusy(choice);
    setError(false);
    try {
      await onResolve(choice);
    } catch {
      setError(true);
      setBusy(null);
    }
  }

  return (
    <div className={stepRootClass}>
      <BackLink label={calendarCopy.day.back} onClick={onBack} />
      <AuthHeading
        title={copy.title(clashes.length)}
        description={change.kind === 'days-off' ? copy.description(formatDaySpan(change.from, change.to)) : copy.descriptionHours}
      />

      <div className="flex flex-col gap-2.5 lg:max-w-[520px]">
        <ul className="flex flex-col gap-2.5">
          {clashes.map((booking) => (
            <li key={booking.id}>
              <ListRow
                title={copy.row(formatDay(dateKey(new Date(booking.startsAt))), formatShortTime(booking.startsAt), booking.customerFirstName)}
                description={calendarCopy.calendar.bookingWith(booking.service, booking.staffName)}
                trailing={<Pill tone={booking.status === 'confirmed' ? 'success' : 'neutral'}>{calendarCopy.calendar.status[booking.status]}</Pill>}
              />
            </li>
          ))}
        </ul>
        <Callout tone="notice" title={copy.nothingSavedTitle} className="mt-1.5">
          {copy.nothingSaved}
        </Callout>
        {error && (
          <Callout tone="error" live>
            {calendarCopy.errors.saveFailed}
          </Callout>
        )}
      </div>

      <StepActions className="lg:max-w-[520px]">
        <Button fullWidth loading={busy === 'ask-to-rebook'} disabled={busy !== null} onClick={() => void choose('ask-to-rebook')}>
          {copy.rebook}
        </Button>
        <Button variant="outline" fullWidth loading={busy === 'keep'} disabled={busy !== null} onClick={() => void choose('keep')}>
          {copy.keep}
        </Button>
        <TextLink onClick={onCancel}>{copy.cancel}</TextLink>
      </StepActions>
    </div>
  );
}
