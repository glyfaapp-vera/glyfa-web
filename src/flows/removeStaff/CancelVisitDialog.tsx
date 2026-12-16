import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { dangerButtonClass } from '@/components/ui/buttonStyles';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { TextLink } from '@/components/ui/TextLink';
import { removeStaffCopy } from '@/data/removeStaffCopy';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import type { CalendarBooking, RemovalDecision } from '@/services/removeStaffApi';
import { visitWhen } from './removalRules';
import block from '@/assets/icons/block-danger.svg';

const copy = removeStaffCopy.cancelVisit;

// M-35.5: a sheet on phones, a pop-up on desktop. it only sets the decision, nothing is sent yet
export function CancelVisitDialog({ booking, personName, onDecide, onClose }: { booking: CalendarBooking; personName: string; onDecide: (decision: RemovalDecision) => void; onClose: () => void }) {
  const desktop = useIsDesktop();
  const customer = booking.customerFirstName;
  const cancel = () => onDecide({ kind: 'cancel' });
  const rebook = () => onDecide({ kind: 'rebook' });
  return (
    <ConfirmSheet title={copy.title(customer)} icon={block} iconClassName="bg-[#ffeded]" onClose={onClose}>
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
    </ConfirmSheet>
  );
}
