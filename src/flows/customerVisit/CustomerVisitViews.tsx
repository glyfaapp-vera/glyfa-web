import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ConfettiCannon } from '@/components/effects/ConfettiCannon';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/Switch';
import { dangerButtonClass } from '@/components/ui/buttonStyles';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { ListRowsSkeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { customerVisitCopy as copy } from '@/data/customerVisitCopy';
import { messageCopy } from '@/data/messageCopy';
import { cn } from '@/lib/cn';
import { formatLagosDayTime, lagosDateKey } from '@/lib/lagosTime';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { AuthApiError } from '@/services/authTypes';
import { customerVisitApi, type CancelWhy, type CustomerVisit } from '@/services/customerVisitApi';
import type { IssueReason } from '@/services/jobTypes';
import type { Channel, ContactPrefs } from '@/services/messageTypes';
import { BookingSheet, DarkButton, Icon, InfoNote, Radio } from '../customerBooking/BookingParts';
import { DayStrip, DayTimesPanel } from '../customerBooking/TimeStep';
import { useDaysAt } from '../customerBooking/useBookingData';
import { LoadFailed } from '../customers/LoadFailed';
import { formatNaira } from '../services/serviceRules';
import calendar from '@/assets/icons/solar-calendar.svg';
import chat from '@/assets/icons/solar-chat-round-dots.svg';
import phone from '@/assets/icons/solar-smartphone.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import chevronRight from '@/assets/icons/solar-chevron-right.svg';
import lock from '@/assets/icons/solar-lock.svg';
import share from '@/assets/icons/solar-share.svg';
import trash from '@/assets/icons/solar-trash-danger.svg';
import trashWhite from '@/assets/icons/solar-trash.svg';
import bookedArt from '@/assets/illustrations/booked.svg';
import sentArt from '@/assets/illustrations/invite-sent.svg';

function Heading({ title, line }: { title: string; line: string }) {
  return (
    <div>
      <h1 tabIndex={-1} className="font-head text-[26px] leading-[34px] font-semibold text-[#070b19] outline-none">
        {title}
      </h1>
      <p className="font-body mt-1.5 text-[14px] leading-5 text-[#666666]">{line}</p>
    </div>
  );
}

/** pinned to the bottom on phones, under the card's content on desktop */
function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e2e4e9] bg-white px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:static lg:mt-6 lg:border-0 lg:p-0">
      <div className="mx-auto flex max-w-[560px] gap-3">{children}</div>
    </div>
  );
}

function BookingCard({ visit }: { visit: CustomerVisit }) {
  return (
    <section className="font-body rounded-[22px] bg-[#070b19] p-[18px] text-white">
      <p className="text-[13px] font-medium text-[#ccd1db]">{copy.manage.yourBooking}</p>
      <p className="font-head mt-1 text-[22px] leading-[33px] font-semibold">{formatLagosDayTime(visit.startsAt)}</p>
      <p className="mt-1 text-[13px] text-[#ccd1db]">{copy.manage.what(visit.service, visit.staffName, formatNaira(visit.price), visit.code)}</p>
    </section>
  );
}

const chipClass = (on: boolean) =>
  cn(
    'group h-[38px] rounded-full border px-3.5 text-[13px] transition-colors focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none',
    on ? 'border-transparent font-semibold text-white' : 'border-[#e2e4e9] bg-white font-medium text-[#666666] hover:border-[#070b19]',
  );

/** one pick from a row of chips, with the gooey highlight. picking it again clears it when allowed */
function Chips<T extends string>({ options, labels, value, onChange, label, clearable = false }: { options: readonly T[]; labels: Record<T, string>; value: T | null; onChange: (value: T | null) => void; label: string; clearable?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className="relative flex flex-wrap gap-2">
      <GooeyPill activeKey={value} fill="bg-[#070b19]" />
      {options.map((option) => (
        <button key={option} type="button" role="radio" aria-checked={option === value} data-goo-active={option === value} onClick={() => onChange(clearable && option === value ? null : option)} className={chipClass(option === value)}>
          <span className={gooeyLabel}>{labels[option]}</span>
        </button>
      ))}
    </div>
  );
}

// C-10.1
export function ManageView({ visit, onChange, onChangeTime }: { visit: CustomerVisit; onChange: (visit: CustomerVisit) => void; onChangeTime: () => void }) {
  const [cancelling, setCancelling] = useState(false);
  const free = visit.freeUntil;
  const business = visit.business.name;
  const row = 'flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#f9fafb] focus-visible:bg-[#f9fafb] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent';
  return (
    <div className="font-body flex flex-col gap-[18px]">
      <Heading title={copy.manage.hi(visit.customerFirstName)} line={copy.manage.line} />
      <BookingCard visit={visit} />
      <ul className="overflow-hidden rounded-[24px] bg-white shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
        {/* TODO(backend): changing and cancelling aren't in the API yet, so they're left out there */}
        {customerVisitApi.support.manage && (
        <>
        <li>
          <button type="button" disabled={!free} onClick={onChangeTime} className={row}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[#f4f5f7]">
              <Icon src={calendar} className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-[#070b19]">{copy.manage.change}</span>
              <span className="mt-0.5 block text-[13px] text-[#666666]">{free ? copy.manage.changeLine(visit.staffName) : copy.manage.changeClosed(business)}</span>
            </span>
            {free && <Icon src={chevronRight} />}
          </button>
        </li>
        <li className="border-t border-[#e2e4e9]">
          <button type="button" onClick={() => setCancelling(true)} className={row}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[#fceded]">
              <Icon src={trash} className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-[#d63030]">{copy.manage.cancel}</span>
              <span className="mt-0.5 block text-[13px] text-[#666666]">{free ? copy.manage.freeUntil(formatLagosDayTime(free)) : copy.manage.pastFree}</span>
            </span>
            <Icon src={chevronRight} />
          </button>
        </li>
        </>
        )}
        <li className={cn(customerVisitApi.support.manage && 'border-t border-[#e2e4e9]')}>
          <Link to={`/visit/${encodeURIComponent(visit.token)}/contact`} className={row}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[#f4f5f7]">
              <Icon src={chat} className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-[#070b19]">{copy.manage.reach}</span>
              <span className="mt-0.5 block text-[13px] text-[#666666]">{copy.manage.reachLine}</span>
            </span>
            <Icon src={chevronRight} />
          </Link>
        </li>
      </ul>
      <InfoNote>{copy.manage.note(business)}</InfoNote>
      {cancelling && (
        <CancelSheet
          visit={visit}
          onClose={() => setCancelling(false)}
          onCancelled={(next) => {
            setCancelling(false);
            onChange(next);
          }}
        />
      )}
    </div>
  );
}

const WHY: readonly CancelWhy[] = ['cant-make-it', 'found-another', 'other'];

// C-10.2. inside the free window the reason is optional; after it, it's needed
function CancelSheet({ visit, onClose, onCancelled }: { visit: CustomerVisit; onClose: () => void; onCancelled: (visit: CustomerVisit) => void }) {
  const toast = useToast();
  const free = Boolean(visit.freeUntil);
  const [why, setWhy] = useState<CancelWhy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function cancel() {
    if (!free && !why) {
      setError(copy.cancel.needWhy);
      return;
    }
    setBusy(true);
    try {
      onCancelled(await customerVisitApi.cancel(visit.token, why));
    } catch (failure) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(failure) });
      setBusy(false);
    }
  }

  return (
    <BookingSheet title={copy.cancel.title} onClose={onClose}>
      <div className="font-body flex flex-col gap-4">
        <div>
          <p className="font-head text-[22px] leading-[33px] font-semibold text-[#070b19]">{copy.cancel.title}</p>
          <p className="mt-4 text-[14px] text-[#666666]">{copy.cancel.line(formatLagosDayTime(visit.startsAt), visit.service, visit.staffName)}</p>
        </div>
        {free ? (
          <p className="flex items-center gap-3 rounded-[20px] bg-[#e5f7eb] px-4 py-3.5 text-[14px] font-semibold text-[#1a8040]">
            <Icon src={checkCircle} className="h-5 w-5" />
            {copy.cancel.free}
          </p>
        ) : (
          <p className="rounded-[20px] bg-[#fff6e0] px-4 py-3.5 text-[14px] font-medium text-[#8a5a00]">{copy.cancel.late(visit.business.name)}</p>
        )}
        <div className="flex flex-col gap-2.5">
          <p className="text-[13px] font-medium text-[#666666]">{free ? copy.cancel.why : copy.cancel.whyNeeded}</p>
          <Chips
            options={WHY}
            labels={copy.cancel.reasons}
            value={why}
            clearable={free}
            label={free ? copy.cancel.why : copy.cancel.whyNeeded}
            onChange={(next) => {
              setWhy(next);
              setError(null);
            }}
          />
          {error && <p className="text-[13px] text-[#bf2626]">{error}</p>}
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="outline" disabled={busy} className="h-[46px] rounded-[16px] border border-[#e2e4e9] lg:h-[46px]" onClick={onClose}>
            {copy.cancel.keep}
          </Button>
          <Button variant="outline" loading={busy} className={cn(dangerButtonClass, 'h-[46px] gap-2 rounded-[16px] px-3 text-[15px] whitespace-nowrap max-[380px]:text-[14px] lg:h-[46px]')} onClick={() => void cancel()}>
            <Icon src={trashWhite} />
            {copy.cancel.confirm}
          </Button>
        </div>
      </div>
    </BookingSheet>
  );
}

// C-10.1 "Change the time": the same person's free times, from the booking page's picker
export function ChangeView({ visit, onMoved }: { visit: CustomerVisit; onMoved: (visit: CustomerVisit) => void }) {
  const toast = useToast();
  const slug = visit.business.slug;
  const days = useDaysAt(slug, visit.serviceId, visit.memberId);
  const openDays = useMemo(() => (days.state.status === 'ready' ? days.state.data.filter((day) => day.status !== 'closed') : []), [days.state]);
  const [date, setDate] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const shownDate = date ?? openDays.find((day) => day.status === 'available')?.date ?? openDays[0]?.date ?? null;
  const day = openDays.find((item) => item.date === shownDate) ?? null;

  async function move() {
    if (!picked) return;
    setSaving(true);
    try {
      const next = await customerVisitApi.changeTime(visit.token, picked);
      toast({ tone: 'success', title: copy.change.moved(formatLagosDayTime(next.startsAt)) });
      onMoved(next);
    } catch (error) {
      const taken = error instanceof AuthApiError && error.code === 'conflict';
      toast({ tone: 'error', title: taken ? copy.change.taken : copy.failed, description: taken ? undefined : requestErrorMessage(error) });
      if (taken) setPicked(null);
      setSaving(false);
    }
  }

  return (
    <div className="font-body flex flex-col gap-5">
      <Heading title={copy.change.title} line={copy.change.line(visit.staffName)} />
      <div className="flex items-center gap-2.5">
        <div className="flex-1 rounded-[16px] bg-[#f4f5f7] px-3.5 py-3">
          <p className="text-[12px] text-[#666666]">{copy.change.now}</p>
          <p className="mt-0.5 text-[14px] text-[#a6abb2]">{formatLagosDayTime(visit.startsAt)}</p>
        </div>
        <span aria-hidden="true" className="text-[#666666]">
          →
        </span>
        <div className={cn('flex-1 rounded-[16px] px-3.5 py-3 transition-colors duration-200', picked ? 'border-[1.5px] border-[#070b19] bg-[#faffcc]' : 'border border-dashed border-[#e2e4e9]')}>
          <p className="text-[12px] text-[#666666]">{copy.change.new}</p>
          <p className="mt-0.5 text-[14px] font-semibold text-[#070b19]">{picked ? formatLagosDayTime(picked) : '—'}</p>
        </div>
      </div>
      {days.state.status === 'failed' ? (
        <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={days.retry} />
      ) : days.state.status === 'ready' ? (
        <>
          <DayStrip days={openDays} selected={shownDate} perPage={5} onPick={(next) => next !== shownDate && (setDate(next), setPicked(null))} />
          {day && (
            <DayTimesPanel
              slug={slug}
              memberId={visit.memberId}
              service={{ id: visit.serviceId }}
              day={day}
              startsAt={picked}
              onPick={(iso) => iso !== visit.startsAt && setPicked(iso)}
              onNextFree={(iso) => {
                setDate(lagosDateKey(iso));
                setPicked(iso);
              }}
            />
          )}
        </>
      ) : (
        days.showSkeleton && <ListRowsSkeleton rows={3} withPill={false} />
      )}
      <ActionBar>
        <DarkButton fullWidth disabled={!picked} loading={saving} onClick={() => void move()}>
          <Icon src={checkCircle} className="h-[18px] w-[18px] invert" />
          {picked ? copy.change.confirm : copy.change.pick}
        </DarkButton>
      </ActionBar>
    </div>
  );
}

// C-12.1
export function ConfirmView({ visit, onChange, onWrong }: { visit: CustomerVisit; onChange: (visit: CustomerVisit) => void; onWrong: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const job = visit.job;
  const paid = job?.paidBy && job.paidBy !== 'not-yet';

  async function confirm() {
    setBusy(true);
    try {
      onChange(await customerVisitApi.confirmJob(visit.token));
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
      setBusy(false);
    }
  }

  return (
    <div className="font-body flex flex-col gap-[18px]">
      <Heading title={copy.confirm.title(visit.customerFirstName)} line={copy.confirm.line(visit.business.name)} />
      <dl className="overflow-hidden rounded-[24px] bg-white text-[14px] shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
        <Row term={copy.confirm.service} value={copy.confirm.serviceValue(visit.service, visit.staffName)} />
        <Row term={copy.confirm.date} value={formatLagosDayTime(visit.startsAt)} />
        {job?.extras.map((extra) => <Row key={extra.id} term={copy.confirm.extra} value={extra.name} />)}
        <div className="flex items-center justify-between bg-[#faffcc] px-4 py-3.5">
          <dt className="text-[15px] font-semibold text-[#070b19]">{paid ? copy.confirm.totalPaid : copy.confirm.total}</dt>
          <dd className="text-[18px] font-semibold text-[#070b19]">{formatNaira(job?.total ?? visit.price)}</dd>
        </div>
      </dl>
      <p className="flex gap-2.5 text-[13px] leading-[18px] text-[#666666] italic">
        <Icon src={lock} className="mt-px h-4 w-4 opacity-70" />
        <span>{copy.confirm.note(visit.business.name)}</span>
      </p>
      <ActionBar>
        <Button variant="outline" disabled={busy} className="h-[46px] flex-1 rounded-[16px] border border-[#e2e4e9] px-3 whitespace-nowrap lg:h-[46px]" onClick={onWrong}>
          {copy.confirm.wrong}
        </Button>
        <DarkButton className="flex-1 px-3 whitespace-nowrap" loading={busy} onClick={() => void confirm()}>
          <Icon src={checkCircle} className="h-[18px] w-[18px] invert" />
          {copy.confirm.yes}
        </DarkButton>
      </ActionBar>
    </div>
  );
}

function Row({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[#e2e4e9] px-4 py-[13px]">
      <dt className="text-[#666666]">{term}</dt>
      <dd className="text-right font-semibold text-[#070b19]">{value}</dd>
    </div>
  );
}

const REASONS: readonly IssueReason[] = ['price', 'not-finished', 'not-happy', 'not-there'];

// C-12.2
export function WrongView({ visit, onSent }: { visit: CustomerVisit; onSent: (visit: CustomerVisit) => void }) {
  const toast = useToast();
  const noteId = useId();
  const [reason, setReason] = useState<IssueReason | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    if (!reason) {
      setError(copy.wrong.needReason);
      return;
    }
    setBusy(true);
    try {
      onSent(await customerVisitApi.reportIssue(visit.token, { reasons: [reason], note }));
    } catch (failure) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(failure) });
      setBusy(false);
    }
  }

  return (
    <div className="font-body flex flex-col gap-[18px]">
      <Heading title={copy.wrong.title} line={copy.wrong.line(visit.ownerFirstName)} />
      <div className="flex flex-col gap-2">
        <Chips
          options={REASONS}
          labels={copy.wrong.reasons}
          value={reason}
          label={copy.wrong.reasonsLabel}
          onChange={(next) => {
            setReason(next);
            setError(null);
          }}
        />
        {error && <p className="text-[13px] text-[#bf2626]">{error}</p>}
      </div>
      <label htmlFor={noteId} className="sr-only">
        {copy.wrong.noteLabel}
      </label>
      <textarea
        id={noteId}
        value={note}
        maxLength={500}
        rows={3}
        placeholder={copy.wrong.placeholder}
        onChange={(event) => setNote(event.target.value)}
        className="min-h-[71px] resize-none rounded-[18px] border border-[#e2e4e9] bg-white px-4 py-3.5 text-[14px] leading-5 text-[#070b19] transition-colors outline-none placeholder:text-[#a6abb2] focus:border-[1.5px] focus:border-[#070b19]"
      />
      <InfoNote>{copy.wrong.note(visit.business.name)}</InfoNote>
      <ActionBar>
        <DarkButton fullWidth loading={busy} onClick={() => void send()}>
          <Icon src={share} className="h-[18px] w-[18px] invert" />
          {copy.wrong.send(visit.ownerFirstName)}
        </DarkButton>
      </ActionBar>
    </div>
  );
}

/** after it's settled: confirmed, questioned, cancelled or gone by. none of these are designed yet */
export function DoneView({ visit }: { visit: CustomerVisit }) {
  // a visit that went ahead books the same again in one tap (C-14); a cancelled one starts fresh
  const bookAgain = visit.status === 'cancelled' ? `/book/${visit.business.slug}` : `/visit/${visit.token}/again`;
  const again = (label: string) => (
    <Link to={bookAgain} className="font-body inline-flex h-[46px] w-full items-center justify-center rounded-[16px] bg-[#070b19] px-5 text-[15px] font-semibold text-white transition-colors hover:bg-[#1d2233] focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none">
      {label}
    </Link>
  );
  if (visit.status === 'confirmed') {
    return (
      <div className="font-body flex flex-col items-center gap-5 pt-4 text-center">
        <ConfettiCannon fireOnMount />
        <img src={bookedArt} alt="" className="h-40 w-[220px]" />
        <Heading title={copy.confirmed.title(visit.customerFirstName)} line={copy.confirmed.line(visit.business.name)} />
        {again(copy.confirmed.again)}
      </div>
    );
  }
  if (visit.status === 'questioned') {
    return (
      <div className="font-body flex flex-col items-center gap-5 pt-4 text-center">
        <img src={sentArt} alt="" className="h-40 w-[220px]" />
        <Heading title={copy.sent.title(visit.ownerFirstName)} line={copy.sent.line} />
      </div>
    );
  }
  if (visit.status === 'cancelled') {
    return (
      <div className="font-body flex flex-col gap-[18px]">
        <Heading title={copy.cancelled.title} line={copy.cancelled.line(visit.business.name)} />
        <div className="opacity-60">
          <BookingCard visit={visit} />
        </div>
        {again(copy.cancelled.again)}
      </div>
    );
  }
  return (
    <div className="font-body flex flex-col gap-[18px]">
      <Heading title={copy.past.title(visit.customerFirstName)} line={copy.past.line} />
      <BookingCard visit={visit} />
      {again(copy.past.again)}
    </div>
  );
}

// X-05.1: how they want to hear from the business. changes always send
export function ContactView({ visit, onSaved }: { visit: CustomerVisit; onSaved: () => void }) {
  const toast = useToast();
  const [prefs, setPrefs] = useState<ContactPrefs | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const business = visit.business.name;
  const r = messageCopy.reach;

  useEffect(() => {
    let cancelled = false;
    customerVisitApi.getContactPrefs(visit.token).then(
      (found) => !cancelled && setPrefs(found),
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [visit.token]);

  async function save() {
    if (!prefs) return;
    setSaving(true);
    try {
      await customerVisitApi.saveContactPrefs(visit.token, prefs);
      toast({ tone: 'success', title: r.saved });
      onSaved();
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
      setSaving(false);
    }
  }

  const channelCard = (channel: Channel, icon: string, title: string, line: string) => {
    const on = prefs?.channel === channel;
    return (
      <button
        type="button"
        role="radio"
        aria-checked={on}
        onClick={() => prefs && setPrefs({ ...prefs, channel })}
        className={cn(
          'flex flex-col gap-2.5 rounded-[20px] p-4 text-left transition-[background-color,border-color,transform] duration-200 focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none active:scale-[0.98] motion-reduce:active:scale-100',
          on ? 'border-[1.5px] border-[#070b19] bg-[#faffcc]' : 'border border-[#e2e4e9] bg-white hover:border-[#a6abb2]',
        )}
      >
        <span className="flex items-center justify-between">
          <Icon src={icon} className="h-[22px] w-[22px]" />
          <Radio on={on} />
        </span>
        <span className="mt-1 text-[15px] font-semibold text-[#070b19]">{title}</span>
        <span className="text-[12px] text-[#666666]">{line}</span>
      </button>
    );
  };

  const row = 'flex items-center gap-3 border-t border-[#e2e4e9] px-4 py-3.5 first:border-t-0';
  return (
    <div className="font-body flex flex-col gap-5">
      <Heading title={r.title} line={r.line(business)} />
      {failed ? (
        <p className="text-[14px] text-[#666666]">{copy.loadFailed}</p>
      ) : !prefs ? (
        <ListRowsSkeleton rows={3} withPill={false} />
      ) : (
        <>
          <div role="radiogroup" aria-label={r.channel} className="grid grid-cols-2 gap-2.5">
            {channelCard('whatsapp', chat, r.whatsapp, r.whatsappLine)}
            {channelCard('sms', phone, r.sms, r.smsLine)}
          </div>
          <ul className="overflow-hidden rounded-[24px] bg-white shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
            <li className={row}>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-[#070b19]">{r.changes}</span>
                <span className="mt-0.5 block text-[13px] text-[#666666]">{r.changesLine}</span>
              </span>
              <span className="shrink-0 rounded-full bg-[#f4f5f7] px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#070b19]">{messageCopy.always}</span>
            </li>
            <li className={row}>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-[#070b19]">{r.reminders}</span>
                <span className="mt-0.5 block text-[13px] text-[#666666]">{r.remindersLine}</span>
              </span>
              <Switch checked={prefs.reminders} onChange={(reminders) => setPrefs({ ...prefs, reminders })} label={r.reminders} size="xl" whiteKnob className="shrink-0" />
            </li>
            <li className={row}>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-[#070b19]">{r.offers}</span>
                <span className="mt-0.5 block text-[13px] text-[#666666]">{r.offersLine}</span>
              </span>
              <Switch checked={prefs.offers} onChange={(offers) => setPrefs({ ...prefs, offers })} label={r.offers} size="xl" whiteKnob className="shrink-0" />
            </li>
          </ul>
          <p className="flex gap-2.5 text-[13px] leading-[18px] text-[#666666] italic">
            <Icon src={lock} className="mt-px h-4 w-4 opacity-70" />
            <span>{r.note(business)}</span>
          </p>
          <ActionBar>
            <DarkButton fullWidth loading={saving} onClick={() => void save()}>
              <Icon src={checkCircle} className="h-[18px] w-[18px] invert" />
              {r.save}
            </DarkButton>
          </ActionBar>
        </>
      )}
    </div>
  );
}
