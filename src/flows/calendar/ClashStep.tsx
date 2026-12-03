import { useEffect, useRef, useState, type ReactNode } from 'react';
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
  /** desktop: a pop-up over the screen the change came from (design). phones: its own screen */
  asDialog: boolean;
  onBack: () => void;
  onResolve: (choice: ClashChoice) => Promise<void>;
  onCancel: () => void;
}

// shown before anything is saved (M-16): the change only applies once a choice is made
export function ClashStep({ pending, asDialog, onBack, onResolve, onCancel }: ClashStepProps) {
  const [busy, setBusy] = useState<ClashChoice | null>(null);
  const [error, setError] = useState(false);
  const { change, clashes } = pending;
  const title = copy.title(clashes.length);
  const description = change.kind === 'days-off' ? copy.description(formatDaySpan(change.from, change.to)) : copy.descriptionHours;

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

  const body = (
    <div className="flex flex-col gap-2.5">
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
  );

  const actions = (
    <>
      <Button fullWidth loading={busy === 'ask-to-rebook'} disabled={busy !== null} onClick={() => void choose('ask-to-rebook')}>
        {copy.rebook}
      </Button>
      <Button variant="outline" fullWidth loading={busy === 'keep'} disabled={busy !== null} onClick={() => void choose('keep')}>
        {copy.keep}
      </Button>
      <TextLink onClick={onCancel}>{copy.cancel}</TextLink>
    </>
  );

  if (asDialog) {
    return (
      <ClashDialog title={title} description={description} onClose={onBack}>
        {body}
        <div className="mt-5 flex flex-col gap-3">{actions}</div>
      </ClashDialog>
    );
  }

  return (
    <div className={stepRootClass}>
      <BackLink label={calendarCopy.day.back} onClick={onBack} />
      <AuthHeading title={title} description={description} />
      {body}
      <StepActions>{actions}</StepActions>
    </div>
  );
}

/** the desktop pop-up: a white card over the dimmed screen, Escape or the backdrop goes back */
function ClashDialog({ title, description, onClose, children }: { title: string; description: string; onClose: () => void; children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    document.title = `${title} · glyfa`;
  }, [title]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-[400px] rounded-[20px] border-0 bg-white p-0 shadow-[0_24px_48px_rgba(16,24,40,0.18)] backdrop:bg-[#0b0f19]/45 motion-safe:animate-dialog-pop motion-safe:backdrop:animate-backdrop-in"
    >
      <div className="p-6">
        <h2 className="font-head text-[19px] font-bold text-[#0b0f19]">{title}</h2>
        <p className="font-body mt-1.5 mb-4 text-[13px] leading-[1.5] text-[#5b6475]">{description}</p>
        {children}
      </div>
    </dialog>
  );
}
