import { useState } from 'react';
import { useNavigate } from 'react-router';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { Switch } from '@/components/ui/Switch';
import { useToast } from '@/components/ui/Toast';
import { customerBookingCopy } from '@/data/customerBookingCopy';
import { waitlistCopy as copy } from '@/data/waitlistCopy';
import { cn } from '@/lib/cn';
import { formatDayShortKey, weekdayOf } from '@/lib/lagosTime';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import type { BookableService, Provider } from '@/services/customerBookingTypes';
import { waitlistApi, type DayPart } from '@/services/waitlistApi';
import { useBooking } from './bookingDraft';
import { checkDetails, formatPhoneTyping, type DetailsErrors } from './bookingRules';
import { BookingSheet, DarkButton, Field, Icon } from './BookingParts';
import history from '@/assets/icons/solar-history.svg';

const PARTS: readonly DayPart[] = ['morning', 'afternoon', 'evening'];

const chip = (on: boolean) =>
  cn(
    'group h-[38px] rounded-full border px-3.5 text-[13px] transition-[background-color,border-color,color,transform] duration-200 focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none active:scale-95 motion-reduce:active:scale-100',
    on ? 'border-transparent bg-[#070b19] font-semibold text-white' : 'border-[#e2e4e9] bg-white font-medium text-[#666666] hover:border-[#070b19]',
  );

// M-21.1: a full day's waitlist. the design has no name or number here; they're asked only when the
// draft doesn't have them yet, as the details step comes after the time
export function WaitlistSheet({ service, date, nextOpen, people, onClose }: { service: BookableService; date: string; nextOpen: string | null; people: Provider[]; onClose: () => void }) {
  const { business, draft, update } = useBooking();
  const navigate = useNavigate();
  const toast = useToast();
  const [parts, setParts] = useState<DayPart[]>(['morning', 'afternoon']);
  const [memberId, setMemberId] = useState<string | null>(draft.memberId);
  const [nextDayToo, setNextDayToo] = useState(Boolean(nextOpen));
  const [errors, setErrors] = useState<DetailsErrors>({});
  const [saving, setSaving] = useState(false);
  const [askDetails] = useState(() => checkDetails(draft.name, draft.phone).e164 === null);
  const day = formatDayShortKey(date);

  function togglePart(part: DayPart) {
    setParts((current) => (current.includes(part) ? current.filter((item) => item !== part) : PARTS.filter((item) => item === part || current.includes(item))));
  }

  async function join() {
    const checked = checkDetails(draft.name, draft.phone);
    setErrors(checked.errors);
    if (!checked.e164) return;
    setSaving(true);
    try {
      const entry = await waitlistApi.join(business.slug, { serviceId: service.id, memberId, date, parts: parts.length === PARTS.length ? [] : parts, nextDayToo: nextDayToo && Boolean(nextOpen), name: draft.name.trim(), phone: checked.e164 });
      toast({ tone: 'success', title: copy.joined });
      navigate(`/waitlist/${entry.id}`);
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
      setSaving(false);
    }
  }

  const anyTime = parts.length === 0 || parts.length === PARTS.length;
  return (
    <BookingSheet title={copy.sheetTitle(day)} onClose={onClose}>
      <div className="font-body flex flex-col gap-4">
        <div>
          <p className="font-head text-[22px] leading-[33px] font-semibold text-[#070b19]">{copy.sheetTitle(day)}</p>
          <p className="mt-4 text-[14px] text-[#666666]">{copy.sheetLine(service.name, service.minutes)}</p>
        </div>

        <div className="flex flex-col gap-2.5">
          <p className="text-[13px] font-medium text-[#666666]">{copy.whatTimes}</p>
          <div role="group" aria-label={copy.whatTimes} className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={anyTime} onClick={() => setParts(anyTime ? ['morning'] : [...PARTS])} className={chip(anyTime)}>
              {copy.anyTime}
            </button>
            {PARTS.map((part) => {
              const on = !anyTime && parts.includes(part);
              return (
                <button key={part} type="button" aria-pressed={on} onClick={() => (anyTime ? setParts([part]) : togglePart(part))} className={chip(on)}>
                  {copy.parts[part]}
                </button>
              );
            })}
          </div>
        </div>

        {people.length > 1 && (
          <div className="flex flex-col gap-2.5">
            <p className="text-[13px] font-medium text-[#666666]">{copy.with}</p>
            <div role="radiogroup" aria-label={copy.with} className="relative flex flex-wrap gap-2">
              <GooeyPill activeKey={memberId ?? 'anyone'} fill="bg-[#070b19]" />
              {[{ id: null, name: copy.anyone }, ...people.map((person) => ({ id: person.id as string | null, name: person.name }))].map((option) => {
                const on = option.id === memberId;
                return (
                  <button
                    key={option.id ?? 'anyone'}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    data-goo-active={on}
                    onClick={() => setMemberId(option.id)}
                    className={cn(chip(on), on && 'bg-transparent')}
                  >
                    <span className={gooeyLabel}>{option.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {nextOpen && (
          <div className="flex items-center gap-3 rounded-[20px] bg-[#f4f5f7] px-4 py-3.5">
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-[#070b19]">{copy.nextDay(formatDayShortKey(nextOpen))}</p>
              <p className="mt-0.5 text-[13px] text-[#666666]">{copy.nextDayLine(weekdayOf(date))}</p>
            </div>
            <Switch checked={nextDayToo} onChange={setNextDayToo} label={copy.nextDay(formatDayShortKey(nextOpen))} size="xl" whiteKnob className="shrink-0" />
          </div>
        )}

        {askDetails && (
          <div className="flex flex-col gap-3">
            <Field label={copy.yourName} error={errors.name}>
              {(props) => <input {...props} autoComplete="name" value={draft.name} onChange={(event) => update({ name: event.target.value })} />}
            </Field>
            <Field label={copy.yourPhone} error={errors.phone} prefix={customerBookingCopy.details.country}>
              {(props) => <input {...props} type="tel" inputMode="tel" autoComplete="tel-national" value={draft.phone} onChange={(event) => update({ phone: formatPhoneTyping(event.target.value) })} />}
            </Field>
          </div>
        )}

        <DarkButton fullWidth loading={saving} onClick={() => void join()}>
          <Icon src={history} className="h-[18px] w-[18px] invert" />
          {copy.join}
        </DarkButton>
      </div>
    </BookingSheet>
  );
}
