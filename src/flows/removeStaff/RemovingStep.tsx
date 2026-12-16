import { useId } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { useDialog } from '@/components/ui/useDialog';
import { removeStaffCopy } from '@/data/removeStaffCopy';
import { cn } from '@/lib/cn';
import type { Removal } from '@/services/removeStaffApi';
import { formatShortTime } from '../calendar/calendarRules';
import { fullStepClass } from '../hours/HoursParts';
import { Padlock } from '../shared/OwnerOnlyNotice';
import { outcomesLine } from './removalRules';
import check from '@/assets/icons/check.svg';

const copy = removeStaffCopy.removing;

// M-35.6. leaving doesn't stop it
export function RemovingStep({ removal, desktop, onClose }: { removal: Removal; desktop: boolean; onClose: () => void }) {
  if (desktop) return <RemovingDialog removal={removal} onClose={onClose} />;
  return (
    <div className={cn(fullStepClass, 'pt-11 text-center')}>
      {/* TODO(design): the illustration is still a placeholder */}
      <Padlock />
      <AuthHeading title={copy.title(removal.name)} description={copy.descriptionPhone} className="[&_h1]:text-[22px]" />
      <Progress removal={removal} />
    </div>
  );
}

function RemovingDialog({ removal, onClose }: { removal: Removal; onClose: () => void }) {
  const titleId = useId();
  return (
    <dialog
      {...useDialog(true, onClose)}
      aria-labelledby={titleId}
      className="m-auto w-[520px] rounded-[24px] border-0 bg-white p-7 text-center shadow-[0_16px_40px_rgba(5,13,31,0.22)] backdrop:bg-[#0a0d1a]/45 motion-safe:animate-dialog-pop motion-safe:backdrop:animate-backdrop-in"
    >
      <Padlock />
      <h2 id={titleId} className="font-head text-[24px] font-semibold leading-[1.5] text-[#070b19]">
        {copy.title(removal.name)}
      </h2>
      <p className="font-body mt-4 mb-4 text-[14px] leading-[17px] text-[#4c5b73]">{copy.description}</p>
      <Progress removal={removal} />
    </dialog>
  );
}

function Progress({ removal }: { removal: Removal }) {
  const { outcomes, bookingsSorted, customersTold, phones, endsBy, removedAt } = removal;
  return (
    <ul aria-live="polite" className="rounded-[16px] border border-[#dce2eb] px-4 py-1.5 text-left">
      {outcomes.length > 0 && (
        <>
          <Row done={bookingsSorted} active title={bookingsSorted ? copy.sorted : copy.sorting} text={outcomesLine(outcomes)} />
          <Row done={customersTold} active={bookingsSorted} title={customersTold ? copy.told : copy.telling} text={(customersTold ? copy.messages : copy.messagesDue)(outcomes.length)} />
        </>
      )}
      <Row done={removedAt !== null} active={outcomes.length === 0 || customersTold} title={copy.signingOut} text={copy.endsBy(phones, formatShortTime(endsBy))} />
    </ul>
  );
}

function Row({ done, active, title, text }: { done: boolean; active: boolean; title: string; text: string }) {
  return (
    <li className="font-body flex items-center gap-3 py-3">
      {done ? (
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#eeff00] motion-safe:animate-dialog-pop">
          <img src={check} alt="" aria-hidden="true" className="h-3.5 w-3.5 lg:h-[11px] lg:w-[11px]" />
        </span>
      ) : (
        <span aria-hidden="true" className={cn('h-6 w-6 shrink-0 rounded-full border-[3px]', active ? 'animate-spin border-[#070b19] border-t-transparent motion-reduce:animate-[spin_1.6s_linear_infinite]' : 'border-[#dce2eb]')} />
      )}
      <div className="min-w-0">
        <p className="text-[14px] font-semibold leading-[17px] text-[#070b19]">{title}</p>
        <p className="mt-0.5 text-[12px] leading-[15px] text-[#4c5b73]">{text}</p>
      </div>
    </li>
  );
}
