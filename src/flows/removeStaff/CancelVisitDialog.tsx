import { useId } from 'react';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { dangerButtonClass } from '@/components/ui/buttonStyles';
import { TextLink } from '@/components/ui/TextLink';
import { useDialog } from '@/components/ui/useDialog';
import { removeStaffCopy } from '@/data/removeStaffCopy';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import type { CalendarBooking, RemovalDecision } from '@/services/removeStaffApi';
import { visitWhen } from './removalRules';
import block from '@/assets/icons/block-danger.svg';

const copy = removeStaffCopy.cancelVisit;

// M-35.5: a sheet on phones, a pop-up on desktop. it only sets the decision, nothing is sent yet
export function CancelVisitDialog({ booking, personName, onDecide, onClose }: { booking: CalendarBooking; personName: string; onDecide: (decision: RemovalDecision) => void; onClose: () => void }) {
  const titleId = useId();
  const desktop = useIsDesktop();
  const customer = booking.customerFirstName;
  const cancel = () => onDecide({ kind: 'cancel' });
  const rebook = () => onDecide({ kind: 'rebook' });
  return (
    <dialog
      {...useDialog(true, onClose)}
      aria-labelledby={titleId}
      className={cn(
        'border-0 bg-white p-0 backdrop:bg-[#0a0d1a]/45 motion-safe:backdrop:animate-backdrop-in',
        'mx-0 mt-auto mb-0 w-full max-w-none rounded-t-[24px] motion-safe:animate-sheet',
        'lg:m-auto lg:w-[460px] lg:rounded-[24px] lg:shadow-[0_16px_40px_rgba(5,13,31,0.22)] motion-safe:lg:animate-dialog-pop',
      )}
    >
      <div className="flex flex-col px-5 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:items-center lg:p-7 lg:text-center">
        <span aria-hidden="true" className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-[#dce2eb] lg:hidden" />
        <span className="mb-4 hidden h-14 w-14 items-center justify-center rounded-full bg-[#ffeded] lg:flex">
          <img src={block} alt="" aria-hidden="true" className="h-[25px] w-[25px]" />
        </span>
        <h2 id={titleId} className="font-head text-[20px] font-semibold leading-[1.5] text-[#070b19] lg:text-[24px]">
          {copy.title(customer)}
        </h2>
        <p className="font-body mt-3.5 text-[14px] leading-[17px] text-[#4c5b73] lg:mt-4">{copy.body(visitWhen(booking), booking.service, customer, personName)}</p>
        {desktop ? (
          <div className="mt-4 flex w-full gap-2.5">
            <Button variant="outline" className="min-w-0 flex-auto whitespace-nowrap lg:h-[42px]" onClick={rebook}>
              <ButtonIcon name="refresh" />
              {copy.rebook(customer)}
            </Button>
            <Button variant="outline" className={cn(dangerButtonClass, 'flex-auto whitespace-nowrap lg:h-[42px]')} onClick={cancel}>
              <ButtonIcon name="block" />
              {copy.confirm}
            </Button>
          </div>
        ) : (
          <div className="mt-3.5 flex flex-col gap-3.5">
            <Button fullWidth onClick={cancel}>
              <ButtonIcon name="block" />
              {copy.confirm}
            </Button>
            <TextLink onClick={rebook}>
              <span className="inline-flex items-center gap-2 py-2">
                <ButtonIcon name="refresh-link" />
                {copy.rebookPhone(customer)}
              </span>
            </TextLink>
          </div>
        )}
      </div>
    </dialog>
  );
}
