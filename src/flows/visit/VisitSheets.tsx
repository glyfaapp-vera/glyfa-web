import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { dangerButtonClass } from '@/components/ui/buttonStyles';
import { Switch } from '@/components/ui/Switch';
import { visitCopy as copy } from '@/data/visitCopy';
import { cn } from '@/lib/cn';
import type { CancelReason, OwnerVisit } from '@/services/visitApi';
import { BookingSheet, DarkButton, Icon, InfoNote } from '../customerBooking/BookingParts';
import { firstName } from '../customers/customerRules';
import { canMarkNoShow, clockOf, dayTimeOf } from './visitRules';
import calendar from '@/assets/icons/solar-calendar.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import closeCircle from '@/assets/icons/solar-close-circle.svg';
import history from '@/assets/icons/solar-restart.svg';
import lock from '@/assets/icons/solar-lock.svg';
import trash from '@/assets/icons/solar-trash-danger.svg';
import trashDark from '@/assets/icons/solar-trash.svg';
import user from '@/assets/icons/solar-user.svg';

export type VisitAction = 'move' | 'no-show' | 'cancel';

/** the three options as rows: in a sheet on phones (M-19.2), under the buttons on desktop */
export function OptionRows({ visit, onPick }: { visit: OwnerVisit; onPick: (action: VisitAction) => void }) {
  const name = firstName(visit.customer.name);
  const noShowOpen = canMarkNoShow(visit);
  const rows: { key: VisitAction; icon: string; title: string; line: string; danger?: boolean; disabled?: boolean }[] = [
    { key: 'move', icon: calendar, title: copy.menu.move, line: copy.menu.moveLine(name) },
    { key: 'no-show', icon: user, title: copy.menu.noShow, line: copy.menu.noShowLine(clockOf(visit.startsAt)), disabled: !noShowOpen },
    { key: 'cancel', icon: trash, title: copy.menu.cancel, line: copy.menu.cancelLine(name), danger: true },
  ];
  return (
    <ul className="font-body">
      {rows.map((row, index) => (
        <li key={row.key} className={cn(index > 0 && 'border-t border-[#e2e4e9]')}>
          <button
            type="button"
            disabled={row.disabled}
            onClick={() => onPick(row.key)}
            className="flex w-full items-center gap-3.5 rounded-[14px] px-1 py-3.5 text-left transition-colors hover:bg-[#f9fafb] focus-visible:bg-[#f9fafb] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
          >
            <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px]', row.danger ? 'bg-[#fdecec]' : 'bg-[#f4f5f7]')}>
              <Icon src={row.icon} />
            </span>
            <span>
              <span className={cn('block text-[15px] font-semibold', row.danger ? 'text-[#bf2626]' : 'text-[#070b19]')}>{row.title}</span>
              <span className="mt-0.5 block text-[13px] text-[#666666]">{row.line}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function OptionsSheet({ visit, onPick, onClose }: { visit: OwnerVisit; onPick: (action: VisitAction) => void; onClose: () => void }) {
  const name = firstName(visit.customer.name);
  return (
    <BookingSheet title={copy.menu.title(name)} onClose={onClose}>
      <div className="font-body">
        <p className="text-[15px] font-semibold text-[#070b19]">{copy.menu.title(name)}</p>
        <p className="mt-0.5 text-[13px] text-[#666666]">{copy.menu.line(dayTimeOf(visit.startsAt), visit.service)}</p>
      </div>
      <OptionRows visit={visit} onPick={onPick} />
      {!canMarkNoShow(visit) && <InfoNote>{copy.menu.note}</InfoNote>}
    </BookingSheet>
  );
}

const REASONS: readonly CancelReason[] = ['customer', 'staff', 'closed', 'other'];

// M-19.5
export function CancelSheet({ visit, busy, onConfirm, onClose }: { visit: OwnerVisit; busy: boolean; onConfirm: (reason: CancelReason, offer: boolean) => void; onClose: () => void }) {
  const name = firstName(visit.customer.name);
  const [reason, setReason] = useState<CancelReason>('customer');
  const [offer, setOffer] = useState(true);
  const label = (key: CancelReason) => (key === 'customer' ? copy.cancel.reasons.customer(name) : copy.cancel.reasons[key]);
  return (
    <BookingSheet title={copy.cancel.title(name)} onClose={onClose}>
      <div className="font-body">
        <p className="font-head text-[22px] leading-[33px] font-semibold text-[#070b19]">{copy.cancel.title(name)}</p>
        <p className="mt-1 text-[14px] text-[#666666]">{copy.cancel.line(dayTimeOf(visit.startsAt), visit.service, visit.staffName)}</p>
      </div>
      <div className="font-body flex flex-col gap-2.5">
        <p className="text-[13px] font-medium text-[#666666]">{copy.cancel.why}</p>
        <div role="radiogroup" aria-label={copy.cancel.why} className="flex flex-wrap gap-2">
          {REASONS.map((key) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={key === reason}
              onClick={() => setReason(key)}
              className={cn(
                'h-9 rounded-full px-3.5 text-[13px] transition-colors focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none',
                key === reason ? 'bg-[#070b19] font-semibold text-white' : 'border border-[#e2e4e9] font-medium text-[#666666] hover:border-[#070b19]',
              )}
            >
              {label(key)}
            </button>
          ))}
        </div>
      </div>
      <div className="font-body flex items-center gap-3 rounded-[20px] bg-[#f4f5f7] px-4 py-3.5">
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-[#070b19]">{copy.cancel.offer(name)}</p>
          <p className="mt-0.5 text-[13px] text-[#666666]">{copy.cancel.offerLine}</p>
        </div>
        <Switch size="xl" whiteKnob checked={offer} label={copy.cancel.offer(name)} onChange={setOffer} />
      </div>
      <InfoNote>{copy.cancel.note(name)}</InfoNote>
      <div className="grid grid-cols-2 gap-2.5">
        <Button variant="outline" disabled={busy} className="h-[46px] rounded-[16px] border border-[#e2e4e9] lg:h-[46px]" onClick={onClose}>
          {copy.cancel.keep}
        </Button>
        <Button variant="outline" loading={busy} className={cn(dangerButtonClass, 'h-[46px] rounded-[16px] lg:h-[46px]')} onClick={() => onConfirm(reason, offer)}>
          <Icon src={trashDark} />
          {copy.cancel.confirm}
        </Button>
      </div>
    </BookingSheet>
  );
}

// M-19.6
export function DidComeSheet({ visit, busy, onCame, onNoShow, onClose }: { visit: OwnerVisit; busy: 'came' | 'no-show' | null; onCame: () => void; onNoShow: () => void; onClose: () => void }) {
  const name = firstName(visit.customer.name);
  return (
    <BookingSheet title={copy.didCome.title(name)} onClose={onClose}>
      <div className="font-body">
        <p className="font-head text-[22px] leading-[33px] font-semibold text-[#070b19]">{copy.didCome.title(name)}</p>
        <p className="mt-1 text-[14px] leading-5 text-[#666666]">{copy.didCome.line(clockOf(visit.startsAt), visit.staffName)}</p>
      </div>
      <div className="font-body flex items-center gap-3 rounded-[20px] bg-[#f4f5f7] px-4 py-3.5">
        <Icon src={history} className="h-5 w-5" />
        <div>
          <p className="text-[14px] font-semibold text-[#070b19]">{copy.didCome.record(name)}</p>
          <p className="mt-0.5 text-[13px] text-[#666666]">{copy.didCome.recordLine(visit.customer.visits, visit.customer.missed)}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Button variant="outline" loading={busy === 'came'} disabled={busy !== null} className="h-[46px] rounded-[16px] border border-[#e2e4e9] lg:h-[46px]" onClick={onCame}>
          <Icon src={checkCircle} />
          {copy.didCome.came}
        </Button>
        <DarkButton loading={busy === 'no-show'} disabled={busy !== null} onClick={onNoShow}>
          <Icon src={closeCircle} />
          {copy.didCome.didnt}
        </DarkButton>
      </div>
      <p className="font-body flex gap-2.5 text-[13px] leading-[18px] text-[#666666] italic">
        <Icon src={lock} className="mt-px h-4 w-4 opacity-60" />
        {copy.didCome.note(visit.staffName)}
      </p>
    </BookingSheet>
  );
}
