import type { ReactNode } from 'react';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { dangerButtonClass, darkButtonClass } from '@/components/ui/buttonStyles';
import { TextLink } from '@/components/ui/TextLink';
import { removeStaffCopy } from '@/data/removeStaffCopy';
import { cn } from '@/lib/cn';
import { removeStaffApi, type StaffProfile } from '@/services/removeStaffApi';
import { fullStepClass, HoursDialog } from '../hours/HoursParts';
import { StepActions } from '../shared/StepActions';
import calendar from '@/assets/icons/calendar.svg';
import check from '@/assets/icons/check.svg';
import signOut from '@/assets/icons/sign-out.svg';

const copy = removeStaffCopy.confirm;

interface ConfirmStepProps {
  person: StaffProfile;
  desktop: boolean;
  busy: boolean;
  onNext: () => void;
  onClose: () => void;
}

// M-35.3, and 35.10 for someone with no bookings: that one removes straight away
export function ConfirmStep({ person, desktop, busy, onNext, onClose }: ConfirmStepProps) {
  const { name, upcomingBookings: bookings } = person;
  const toSort = bookings > 0;
  const title = copy.title(name);
  const description = toSort ? copy.description : copy.nothingToSort(name);
  const list = (
    <ul className="flex flex-col gap-1 lg:gap-4">
      {toSort && (
        <Effect icon={calendar} title={copy.bookings(bookings)}>
          {removeStaffApi.canCancelVisits ? copy.bookingsBody : copy.bookingsBodyNoCancel}
        </Effect>
      )}
      <Effect icon={signOut} title={copy.signedOut}>
        {toSort ? copy.signedOutBody : copy.signedOutShort}
      </Effect>
      <Effect icon={check} title={copy.past}>
        {toSort && person.pastVisits !== null ? copy.pastBody(person.pastVisits) : copy.pastShort}
      </Effect>
    </ul>
  );
  const next = (
    <>
      <ButtonIcon name={toSort ? 'arrow-right' : 'remove-person'} />
      {toSort ? copy.next : removeStaffCopy.profile.removeName(name)}
    </>
  );

  if (desktop) {
    return (
      <HoursDialog title={title} description={description} onClose={() => !busy && onClose()} className={toSort ? 'w-[560px]' : 'w-[520px]'}>
        {list}
        <div className="mt-4 flex justify-end gap-2.5">
          <Button variant="outline" className="lg:h-[42px]" disabled={busy} onClick={onClose}>
            {copy.keep(name)}
          </Button>
          <Button variant="outline" className={cn(toSort ? darkButtonClass : dangerButtonClass, 'lg:h-[42px]')} loading={busy} onClick={onNext}>
            {next}
          </Button>
        </div>
      </HoursDialog>
    );
  }
  return (
    <div className={fullStepClass}>
      <BackLink label={name} onClick={onClose} />
      <AuthHeading title={title} description={description} />
      {list}
      <StepActions>
        <Button fullWidth loading={busy} onClick={onNext}>
          {next}
        </Button>
        <TextLink disabled={busy} onClick={onClose}>
          <span className="inline-flex items-center gap-2">
            <ButtonIcon name="arrow-left-link" />
            {copy.keep(name)}
          </span>
        </TextLink>
      </StepActions>
    </div>
  );
}

function Effect({ icon, title, children }: { icon: string; title: string; children: ReactNode }) {
  return (
    <li className="font-body flex gap-3 py-3 lg:py-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f4f6fa] lg:h-10 lg:w-10">
        <img src={icon} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
      </span>
      <div className="min-w-0">
        <p className="text-[15px] font-semibold leading-[18px] text-[#070b19]">{title}</p>
        <p className="mt-0.5 text-[13px] leading-4 text-[#4c5b73]">{children}</p>
      </div>
    </li>
  );
}
