import { useId, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { useToast } from '@/components/ui/Toast';
import { staffBookingCopy } from '@/data/staffBookingCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { bookingApi, type ChangeKind } from '@/services/bookingApi';
import type { HomeBooking } from '@/services/homeTypes';
import { RateChips } from '../commission/RateParts';
import { formatBookingDay } from '../home/homeRules';
import { fullStepClass, HoursDialog } from '../hours/HoursParts';
import { StepActions } from '../shared/StepActions';
import { StaffHome } from './StaffHome';
import { visitState } from './visitMarks';
import arrowRight from '@/assets/icons/arrow-right.svg';

const copy = staffBookingCopy.ask;
const KINDS: readonly ChangeKind[] = ['move', 'give', 'cancel'];
const NOTE_MAX = 300;

// M-33.6: a page on phones, a pop-up over their bookings on desktop
export function AskOwnerPage() {
  const { home, business } = useAppData();
  const desktop = useIsDesktop();
  // owners change bookings in the calendar
  if (home.role !== 'staff') return <Navigate to="/app/calendar" replace />;
  const form = <AskForm bookings={home.myBookings} ownerName={business.ownerName} desktop={desktop} />;
  if (!desktop) return form;
  return (
    <>
      <StaffHome bookings={home.myBookings} />
      {form}
    </>
  );
}

function AskForm({ bookings, ownerName, desktop }: { bookings: HomeBooking[]; ownerName: string; desktop: boolean }) {
  const navigate = useNavigate();
  const toast = useToast();
  const id = useId();
  const [params] = useSearchParams();
  const from = params.get('booking');
  // a visit that started being marked is past changing
  const open = bookings.filter((booking) => ['confirmed', 'pending'].includes(visitState(booking)));
  const [bookingId, setBookingId] = useState(() => (open.find((booking) => booking.id === from) ?? open[0])?.id ?? '');
  const [change, setChange] = useState<ChangeKind>('move');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const chosen = open.find((booking) => booking.id === bookingId);

  const close = () => navigate(from ? `/app/bookings/${encodeURIComponent(from)}` : '/app', { replace: true });

  async function send() {
    if (!chosen) return;
    setSending(true);
    try {
      await bookingApi.requestChange({ bookingId: chosen.id, change, note: note.trim() });
      toast({ title: copy.sent(ownerName) });
      close();
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
      setSending(false);
    }
  }

  const label = 'font-body text-[13px] font-semibold leading-4 text-[#4c5b73]';
  const what = (booking: HomeBooking) => staffBookingCopy.visit.title(booking.service, booking.customerFirstName);
  const fields = chosen ? (
    <div className="flex flex-col gap-3.5 lg:gap-4">
      <label htmlFor={`${id}-booking`} className={label}>
        {copy.which}
      </label>
      {/* the phone's own picker opens from the whole row */}
      <div className="font-body relative flex min-h-[66px] items-center gap-3 rounded-[14px] border border-[#dce2eb] bg-white px-4 py-3.5 transition-colors focus-within:ring-2 focus-within:ring-[#070b19] hover:bg-[#fdffe3]">
        <div aria-hidden="true" className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-[18px] text-[#070b19]">{formatBookingDay(chosen.startsAt)}</p>
          <p className="mt-0.5 text-[13px] leading-4 text-[#4c5b73]">{what(chosen)}</p>
        </div>
        <img src={arrowRight} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
        <select id={`${id}-booking`} value={bookingId} disabled={sending} onChange={(event) => setBookingId(event.target.value)} className="absolute inset-0 h-full w-full cursor-pointer appearance-none text-[16px] opacity-0">
          {open.map((booking) => (
            <option key={booking.id} value={booking.id}>
              {copy.option(formatBookingDay(booking.startsAt), what(booking))}
            </option>
          ))}
        </select>
      </div>
      <p className={label}>{copy.what}</p>
      <RateChips label={copy.what} options={KINDS} value={change} format={(kind) => copy.kinds[kind]} onChange={(kind) => !sending && setChange(kind)} />
      <label htmlFor={`${id}-note`} className={label}>
        {copy.note(ownerName)}
      </label>
      <textarea
        id={`${id}-note`}
        value={note}
        maxLength={NOTE_MAX}
        disabled={sending}
        onChange={(event) => setNote(event.target.value)}
        // 16px on phones, or iOS zooms in
        className="font-body h-24 w-full resize-none rounded-[14px] border-[1.5px] border-[#070b19] bg-white px-[18px] py-4 text-[16px] leading-[1.35] text-[#070b19] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] lg:h-[90px] lg:text-[14px]"
      />
    </div>
  ) : (
    <p className="font-body text-[14px] text-[#4c5b73]">{copy.none}</p>
  );
  const sendText = (
    <>
      <ButtonIcon name="arrow-right" />
      {copy.send(ownerName)}
    </>
  );

  if (desktop) {
    return (
      <HoursDialog title={copy.title(ownerName)} description={copy.description(ownerName)} onClose={() => !sending && close()} className="w-[560px]">
        {fields}
        <div className="mt-4 flex justify-end gap-2.5">
          <Button variant="outline" className="lg:h-[42px]" disabled={sending} onClick={close}>
            {copy.cancel}
          </Button>
          <Button variant="outline" className={cn(darkButtonClass, 'lg:h-[42px]')} loading={sending} disabled={!chosen} onClick={() => void send()}>
            {sendText}
          </Button>
        </div>
      </HoursDialog>
    );
  }
  return (
    <div className={fullStepClass}>
      <BackLink label={copy.back} onClick={() => navigate('/app')} />
      <AuthHeading title={copy.title(ownerName)} description={copy.description(ownerName)} />
      {fields}
      <StepActions className="max-lg:mt-0 max-lg:pt-3.5">
        <Button fullWidth loading={sending} disabled={!chosen} onClick={() => void send()}>
          {sendText}
        </Button>
      </StepActions>
    </div>
  );
}
