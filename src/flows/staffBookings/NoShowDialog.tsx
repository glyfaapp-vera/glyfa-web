import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { TextLink } from '@/components/ui/TextLink';
import { staffBookingCopy } from '@/data/staffBookingCopy';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import type { HomeBooking } from '@/services/homeTypes';
import { formatShortTime } from '../calendar/calendarRules';
import { noShowFrom } from './visitMarks';
import block from '@/assets/icons/block.svg';
import clock from '@/assets/icons/clock.svg';

const copy = staffBookingCopy.noShow;

// M-33.5. Yes waits until 15 minutes after the start
export function NoShowDialog({ booking, ownerName, saving, onConfirm, onClose }: { booking: HomeBooking; ownerName: string | null; saving: boolean; onConfirm: () => void; onClose: () => void }) {
  const desktop = useIsDesktop();
  const from = noShowFrom(booking);
  const [now, setNow] = useState(() => new Date().toISOString());
  const open = now >= from;
  // it opens by itself while they're looking at it
  useEffect(() => {
    if (open) return;
    const timer = setInterval(() => setNow(new Date().toISOString()), 5000);
    return () => clearInterval(timer);
  }, [open]);

  const yes = (
    <>
      <ButtonIcon name={open ? 'block' : 'block-disabled'} />
      {copy.confirm}
    </>
  );
  return (
    <ConfirmSheet title={copy.title(booking.customerFirstName)} icon={block} iconClassName="bg-[#edf1f6]" onClose={() => !saving && onClose()} className="lg:w-[480px]">
      <p className="font-body mt-3.5 text-[14px] leading-[17px] text-[#4c5b73] lg:mt-4">{copy.body(booking.customerFirstName, formatShortTime(booking.startsAt), booking.service, ownerName)}</p>
      <p className="font-body mt-3.5 flex gap-2.5 rounded-[14px] bg-[#edf1f6] px-3.5 py-3 text-left text-[13px] font-medium leading-4 text-[#070b19] lg:mt-4">
        <img src={clock} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
        {copy.from(formatShortTime(from))}
      </p>
      {desktop ? (
        <div className="mt-4 flex w-full gap-2.5">
          <Button variant="outline" className="flex-1 lg:h-[42px]" disabled={saving} onClick={onClose}>
            {copy.keep}
          </Button>
          <Button variant="outline" className={cn(darkButtonClass, 'flex-1 lg:h-[42px]')} loading={saving} disabled={!open} onClick={onConfirm}>
            {yes}
          </Button>
        </div>
      ) : (
        <div className="mt-3.5 flex flex-col gap-3.5">
          <Button fullWidth loading={saving} disabled={!open} onClick={onConfirm}>
            {yes}
          </Button>
          <TextLink disabled={saving} onClick={onClose}>
            <span className="inline-flex items-center gap-2 py-2">
              <ButtonIcon name="arrow-left-link" />
              {copy.keep}
            </span>
          </TextLink>
        </div>
      )}
    </ConfirmSheet>
  );
}
