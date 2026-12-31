import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ConfettiCannon, type ConfettiApi } from '@/components/effects/ConfettiCannon';
import { BackLink } from '@/components/app/BackLink';
import { Button } from '@/components/ui/Button';
import { ListRowsSkeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { jobCopy } from '@/data/jobCopy';
import { visitCopy as copy } from '@/data/visitCopy';
import { cn } from '@/lib/cn';
import { formatPhoneForDisplay } from '@/lib/phone';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { AuthApiError } from '@/services/authTypes';
import { availabilityApi } from '@/services/availabilityApi';
import type { TeamPerson } from '@/services/availabilityTypes';
import { serviceApi } from '@/services/serviceApi';
import { visitApi, type CancelReason, type OwnerVisit } from '@/services/visitApi';
import { whatsAppLink } from '../calendar/visitRules';
import { BookingBar, DarkButton, Icon, InfoNote } from '../customerBooking/BookingParts';
import { Avatar } from '../customers/CustomerParts';
import { firstName } from '../customers/customerRules';
import { LoadFailed } from '../customers/LoadFailed';
import { formatNaira } from '../services/serviceRules';
import { FreeTimes, useFreeDays, useSuggestedNext } from './FreeTimes';
import { totalOf } from './jobRules';
import { JOB_STATES, JobBody } from './JobView';
import { SentMessages } from '../messages/SentMessages';
import { messageCopy } from '@/data/messageCopy';
import { CancelSheet, DidComeSheet, OptionRows, OptionsSheet, type VisitAction } from './VisitSheets';
import { capital, clockOf, dayOf, dayTimeOf, gapWeeks, hoursSince, hoursUntil, shortDayTimeOf, visitState, whenSaid, type VisitState } from './visitRules';
import calendarAdd from '@/assets/icons/solar-calendar-add.svg';
import chat from '@/assets/icons/solar-chat-round-dots.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import clock from '@/assets/icons/solar-clock-circle.svg';
import closeCircle from '@/assets/icons/solar-close-circle.svg';
import dots from '@/assets/icons/solar-menu-dots.svg';
import arrowRight from '@/assets/icons/solar-arrow-right.svg';
import restart from '@/assets/icons/solar-restart.svg';
import share from '@/assets/icons/solar-share.svg';
import sentArt from '@/assets/illustrations/invite-sent.svg';

export type VisitViewName = 'details' | 'move' | 'next' | 'sent' | 'messages';

interface VisitViewProps {
  id: string;
  view: VisitViewName;
  go: (view: VisitViewName, options?: { replace?: boolean }) => void;
  /** a page on phones, the calendar's side panel on desktop */
  layout: 'page' | 'drawer';
  /** back to the calendar */
  onClose: () => void;
}

// M-18 and M-19: one visit from the owner's side
export function VisitView({ id, view, go, layout, onClose }: VisitViewProps) {
  const toast = useToast();
  const [visit, setVisit] = useState<OwnerVisit | null>(null);
  const [failed, setFailed] = useState<'failed' | 'not-found' | null>(null);
  const [sent, setSent] = useState<OwnerVisit | null>(null);

  const load = useCallback(async () => {
    setFailed(null);
    try {
      setVisit(await visitApi.getVisit(id));
    } catch (error) {
      setFailed(error instanceof AuthApiError && error.code === 'not-found' ? 'not-found' : 'failed');
    }
  }, [id]);

  useEffect(() => {
    setVisit(null);
    void load();
  }, [load]);

  const fail = (error: unknown) => toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });

  // a finished job waits for the customer: look again every 15 seconds and when the tab comes back
  const state = visit ? visitState(visit) : null;
  useEffect(() => {
    if (state !== 'confirming' && state !== 'issue') return;
    const refresh = () => void visitApi.getVisit(id).then(setVisit, () => undefined);
    const timer = window.setInterval(refresh, 15_000);
    const onShow = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onShow);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [state, id]);

  // M-05.3: the customer confirmed while this was open
  const navigate = useNavigate();
  const confetti = useRef<ConfettiApi>(null);
  const previous = useRef(state);
  useEffect(() => {
    const was = previous.current;
    previous.current = state;
    if (was !== 'confirming' || state !== 'confirmed' || !visit?.job) return;
    const customerId = visit.customer.id;
    confetti.current?.celebrate();
    toast({
      tone: 'success',
      title: jobCopy.confirmed.toast(firstName(visit.customer.name), formatNaira(totalOf(visit.job))),
      action: customerId ? { label: jobCopy.confirmed.view, onClick: () => navigate(`/app/customers/view/${customerId}`) } : undefined,
      duration: 6000,
    });
  }, [state, visit, toast, navigate]);

  if (failed === 'not-found') return <Shell layout={layout} back={copy.back} onBack={onClose}><p className="font-body text-[14px] text-[#666666]">{copy.notFound}</p></Shell>;
  if (failed) return <Shell layout={layout} back={copy.back} onBack={onClose}><LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={() => void load()} /></Shell>;
  if (!visit) return <Shell layout={layout} back={copy.back} onBack={onClose}><ListRowsSkeleton rows={4} withPill={false} /></Shell>;

  const name = firstName(visit.customer.name);
  if (view === 'move') {
    return (
      <MoveView
        visit={visit}
        layout={layout}
        onBack={() => go('details')}
        onSent={(next) => {
          setVisit(next);
          go('details', { replace: true });
          toast({
            tone: 'success',
            title: copy.move.sent(name),
            action: { label: copy.move.undo, onClick: () => void visitApi.withdrawMove(next.id).then(setVisit, fail) },
          });
        }}
      />
    );
  }
  if (view === 'next') {
    return (
      <NextView
        visit={visit}
        layout={layout}
        onBack={() => go('details')}
        onSent={(offer) => {
          setSent(offer);
          go('sent', { replace: true });
        }}
      />
    );
  }
  if (view === 'messages') return <SentMessages visit={visit} layout={layout} onBack={() => go('details')} />;
  if (view === 'sent') {
    if (!sent) {
      // a refresh lost the offer: back to the visit
      go('details', { replace: true });
      return null;
    }
    return <SentView offer={sent} layout={layout} onDone={() => go('details', { replace: true })} />;
  }
  return (
    <>
      <ConfettiCannon apiRef={confetti} />
      <Details
        visit={visit}
        layout={layout}
        onBack={onClose}
        onChange={setVisit}
        onMove={() => go('move')}
        onNext={() => go('next')}
        onMessages={() => go('messages')}
        onOffered={(offer) => {
          setSent(offer);
          go('sent');
        }}
      />
    </>
  );
}

/** the page's or panel's frame: back link, then the content */
function Shell({ layout, back, onBack, children, footer, panelTitle }: { layout: 'page' | 'drawer'; back: string; onBack: () => void; children: ReactNode; footer?: ReactNode; panelTitle?: string }) {
  return (
    <div className={cn('font-body flex flex-col gap-5', layout === 'page' ? 'animate-step pb-32' : 'min-h-full px-7 pt-7 pb-6')}>
      {layout === 'drawer' && panelTitle ? (
        // M-20.2 desktop: the panel's name and a round close button
        <div className="flex items-center justify-between pb-4">
          <p className="text-[15px] font-semibold text-[#070b19]">{panelTitle}</p>
          <Button variant="outline" aria-label={jobCopy.close} title={jobCopy.close} className="h-9 w-9 rounded-full border border-[#e2e4e9] px-0 lg:h-9" onClick={onBack}>
            <Icon src={arrowRight} className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <BackLink label={back} onClick={onBack} />
      )}
      {children}
      {footer && (layout === 'page' ? footer : <div className="sticky bottom-0 mt-auto -mx-7 border-t border-[#e2e4e9] bg-white px-7 pt-4">{footer}</div>)}
    </div>
  );
}

const PILL: Record<VisitState, string> = {
  upcoming: 'bg-[#e5f7eb] text-[#1a8040]',
  due: 'bg-[#eeff00] text-[#070b19]',
  'in-progress': 'bg-[#eeff00] text-[#070b19]',
  confirming: 'bg-[#eeff00] text-[#070b19]',
  confirmed: 'bg-[#e5f7eb] text-[#1a8040]',
  issue: 'bg-[#fdecec] text-[#d93a3a]',
  arrived: 'bg-[#e5f7eb] text-[#1a8040]',
  done: 'bg-[#e5f7eb] text-[#1a8040]',
  moving: 'bg-[#eeff00] text-[#070b19]',
  waiting: 'bg-[#eeff00] text-[#070b19]',
  'no-show': 'bg-[#fdecec] text-[#d93a3a]',
  cancelled: 'bg-[#f4f5f7] text-[#666666]',
};

function statusText(visit: OwnerVisit, state: VisitState): { text: string; tone: string } {
  const name = firstName(visit.customer.name);
  switch (state) {
    case 'waiting': {
      const hours = visit.waiting ? hoursSince(visit.waiting.sentAt) : 0;
      return hours >= 24 ? { text: copy.status.noReply(hours), tone: PILL['no-show'] } : { text: copy.status.waitingFor(name), tone: PILL.waiting };
    }
    case 'moving':
      return { text: copy.status.waitingFor(name), tone: PILL.moving };
    case 'due':
      return { text: jobCopy.status.due, tone: PILL.due };
    case 'arrived':
      return { text: jobCopy.status.here, tone: PILL.arrived };
    case 'in-progress':
      return { text: jobCopy.status.inProgress, tone: PILL['in-progress'] };
    case 'confirming':
      return { text: jobCopy.status.waitingFor(name), tone: PILL.confirming };
    case 'confirmed':
      return { text: jobCopy.status.confirmed, tone: PILL.confirmed };
    case 'issue':
      return { text: jobCopy.status.issue(name), tone: PILL.issue };
    case 'done':
      return { text: copy.status.done, tone: PILL.done };
    case 'no-show':
      return { text: copy.status.noShow, tone: PILL['no-show'] };
    case 'cancelled':
      return { text: copy.status.cancelled, tone: PILL.cancelled };
    default:
      return { text: copy.status.confirmed, tone: PILL.upcoming };
  }
}

/** the dark card: the day and the time, or the time asked about */
function WhenCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[22px] bg-[#070b19] p-[18px]">
      <p className="text-[13px] font-medium text-[#ccd1db]">{label}</p>
      <p className="mt-1 text-[20px] leading-[30px] font-semibold text-white">{value}</p>
    </div>
  );
}

function Details({
  visit,
  layout,
  onBack,
  onChange,
  onMove,
  onNext,
  onMessages,
  onOffered,
}: {
  visit: OwnerVisit;
  layout: 'page' | 'drawer';
  onBack: () => void;
  onChange: (visit: OwnerVisit) => void;
  onMove: () => void;
  onNext: () => void;
  onMessages: () => void;
  onOffered: (offer: OwnerVisit) => void;
}) {
  const toast = useToast();
  const [sheet, setSheet] = useState<'options' | 'cancel' | 'did-come' | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const state = visitState(visit);
  const name = firstName(visit.customer.name);
  const drawer = layout === 'drawer';
  const { manage, messages } = visitApi.support;
  // nobody can mark it where the backend can't, so one that's over doesn't stay "Due now"
  const status = !manage && state === 'due' && Date.now() > Date.parse(visit.endsAt) ? { text: copy.status.confirmed, tone: PILL.upcoming } : statusText(visit, state);
  const actionable = manage && (state === 'upcoming' || state === 'due' || state === 'arrived');

  async function run(key: string, call: () => Promise<OwnerVisit>, said?: string) {
    setBusy(key);
    try {
      const next = await call();
      onChange(next);
      setSheet(null);
      if (said) toast({ tone: 'success', title: said });
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
    }
    setBusy(null);
  }

  const pick = (action: VisitAction) => {
    setSheet(null);
    if (action === 'move') onMove();
    else if (action === 'cancel') setSheet('cancel');
    else setSheet('did-come');
  };

  const message = visit.customer.phone && (
    <Button variant="outline" className="h-[46px] flex-1 rounded-[16px] border border-[#e2e4e9] lg:h-[46px]" onClick={() => window.open(whatsAppLink(visit.customer.phone!), '_blank', 'noopener')}>
      <Icon src={chat} />
      {state === 'waiting' ? copy.waiting.message(name) : copy.message}
    </Button>
  );

  let body: ReactNode;
  if (manage && JOB_STATES.includes(state)) {
    body = (
      <>
        <JobBody visit={visit} state={state} layout={layout} onChange={onChange} onDidntCome={() => setSheet('did-come')} onNext={onNext} onOffered={onOffered} />
        {drawer && actionable && <OptionRows visit={visit} onPick={pick} />}
      </>
    );
  } else if (state === 'moving' && visit.move) {
    const move = visit.move;
    body = (
      <>
        <WhenCard label={copy.moving.askedTo} value={dayTimeOf(move.startsAt)} />
        <div className="flex flex-col gap-3.5 rounded-[20px] bg-white px-4 py-4 shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
          <TimelineRow icon={share} yellow title={copy.moving.youSent} line={capital(copy.moving.sentAt(whenSaid(move.sentAt)))} />
          {move.remindedAt && <TimelineRow icon={restart} title={copy.moving.reminded(whenSaid(move.remindedAt))} />}
          <TimelineRow icon={clock} title={copy.moving.waiting(name)} line={copy.moving.stays(shortDayTimeOf(visit.startsAt))} />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="outline" disabled={Boolean(move.remindedAt)} loading={busy === 'remind'} className="h-[46px] rounded-[16px] border border-[#e2e4e9] lg:h-[46px]" onClick={() => void run('remind', () => visitApi.remindMove(visit.id), copy.moving.reminderSent(name))}>
            <Icon src={restart} />
            {copy.moving.remind(name)}
          </Button>
          <Button variant="outline" loading={busy === 'withdraw'} className="h-[46px] rounded-[16px] border border-[#e2e4e9] lg:h-[46px]" onClick={() => void run('withdraw', () => visitApi.withdrawMove(visit.id), copy.moving.withdrawn)}>
            <Icon src={closeCircle} />
            {copy.moving.withdraw}
          </Button>
        </div>
      </>
    );
  } else if (state === 'waiting' && visit.waiting) {
    const waiting = visit.waiting;
    const hoursLeft = hoursUntil(waiting.freesAt);
    body = (
      <>
        <WhenCard label={copy.waiting.title(name)} value={dayTimeOf(visit.startsAt)} />
        <div className="flex flex-col gap-3 rounded-[20px] bg-[#f4f5f7] px-4 py-3.5 text-[13px]">
          <p className="flex items-center gap-2.5 text-[#070b19]">
            <Icon src={checkCircle} className="h-4 w-4" />
            {copy.waiting.sent(whenSaid(waiting.sentAt))}
          </p>
          <p className="flex items-center gap-2.5 text-[#070b19]">
            <Icon src={restart} className="h-4 w-4" />
            {waiting.remindedAt ? copy.waiting.reminded(whenSaid(waiting.remindedAt).replace(/^today, .*/, 'this morning')) : copy.waiting.notReminded}
          </p>
          <p className="flex items-center gap-2.5 font-semibold text-[#d93a3a]">
            <Icon src={clock} className="h-4 w-4" />
            {copy.waiting.freesIn(hoursLeft)}
          </p>
        </div>
        <div className="flex gap-2.5">
          {visit.customer.phone && (
            <DarkButton className="flex-1" onClick={() => window.open(whatsAppLink(visit.customer.phone!), '_blank', 'noopener')}>
              <Icon src={chat} />
              {copy.waiting.message(name)}
            </DarkButton>
          )}
          <Button variant="outline" loading={busy === 'free'} className="h-[46px] flex-1 rounded-[16px] border border-[#e2e4e9] lg:h-[46px]" onClick={() => void run('free', () => visitApi.freeWaiting(visit.id), copy.waiting.freed)}>
            <Icon src={clock} />
            {copy.waiting.free}
          </Button>
        </div>
        <InfoNote>{copy.waiting.freeNote(name)}</InfoNote>
      </>
    );
  } else if (manage && state === 'done') {
    body = (
      <>
        <WhenCard label={dayOf(visit.startsAt)} value={copy.span(clockOf(visit.startsAt), clockOf(visit.endsAt))} />
        <NextCard visit={visit} onOther={onNext} onOffered={onOffered} />
      </>
    );
  } else {
    body = (
      <>
        <WhenCard label={dayOf(visit.startsAt)} value={copy.span(clockOf(visit.startsAt), clockOf(visit.endsAt))} />
        <dl className="overflow-hidden rounded-[24px] bg-white text-[14px] shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
          <Row term={copy.rows.service} value={visit.service} />
          <Row term={copy.rows.with} value={visit.staffName} />
          {visit.customer.phone && <Row term={copy.rows.phone} value={formatPhoneForDisplay(visit.customer.phone)} />}
          {visit.bookedVia && <Row term={copy.rows.booked} value={copy.bookedVia[visit.bookedVia]} />}
        </dl>
        {state !== 'cancelled' && (manage || message) && (
          <div className="flex gap-2.5">
            {manage && (
              <Button variant="outline" className="h-[46px] flex-1 rounded-[16px] border-0 bg-[#eeff00] lg:h-[46px]" onClick={onNext}>
                <Icon src={calendarAdd} />
                {copy.bookNext}
              </Button>
            )}
            {message}
          </div>
        )}
        {/* desktop shows the options under the buttons, as M-19.1 draws it */}
        {drawer && actionable && <OptionRows visit={visit} onPick={pick} />}
      </>
    );
  }

  return (
    <Shell layout={layout} back={copy.back} onBack={onBack} panelTitle={manage && JOB_STATES.includes(state) && !actionable ? jobCopy.panelTitle : undefined}>
      <div className="flex items-center gap-3.5">
        <Avatar name={visit.customer.name} className="h-12 w-12 text-[18px]" />
        <div className="min-w-0 flex-1">
          <h1 tabIndex={-1} className="font-head truncate text-[22px] leading-[33px] font-semibold text-[#070b19] outline-none">
            {visit.customer.name}
          </h1>
          <span className={cn('mt-1 inline-block rounded-full px-2.5 py-1 text-[12px] leading-[15px] font-semibold', status.tone)}>{status.text}</span>
        </div>
        {!drawer && actionable && (
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={copy.options(name)}
            onClick={() => setSheet('options')}
            className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[12px] border border-[#e2e4e9] transition-colors hover:border-[#070b19] focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none"
          >
            <Icon src={dots} />
          </button>
        )}
      </div>
      {body}
      {/* M-40.3 has no drawn way in yet: a quiet link under the visit */}
      {messages && state !== 'waiting' && (
        <button type="button" onClick={onMessages} className="flex items-center gap-2 self-start rounded-[8px] text-[14px] font-semibold text-[#0e7c86] underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none">
          <Icon src={chat} className="h-4 w-4" />
          {messageCopy.sent.link(name)}
        </button>
      )}

      {sheet === 'options' && <OptionsSheet visit={visit} onPick={pick} onClose={() => setSheet(null)} />}
      {sheet === 'cancel' && (
        <CancelSheet
          visit={visit}
          busy={busy === 'cancel'}
          onClose={() => setSheet(null)}
          onConfirm={(reason: CancelReason, offer: boolean) => void run('cancel', () => visitApi.cancelVisit(visit.id, reason, offer), copy.cancel.done(name))}
        />
      )}
      {sheet === 'did-come' && (
        <DidComeSheet
          visit={visit}
          busy={busy === 'came' ? 'came' : busy === 'no-show' ? 'no-show' : null}
          onClose={() => setSheet(null)}
          onCame={() => void run('came', () => visitApi.markCame(visit.id), copy.didCome.savedCame)}
          onNoShow={() => void run('no-show', () => visitApi.markNoShow(visit.id), copy.didCome.savedNoShow(name))}
        />
      )}
    </Shell>
  );
}

function Row({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[#e2e4e9] px-4 py-[13px] last:border-b-0">
      <dt className="text-[#666666]">{term}</dt>
      <dd className="text-right font-semibold text-[#070b19]">{value}</dd>
    </div>
  );
}

function TimelineRow({ icon, title, line, yellow = false }: { icon: string; title: string; line?: string; yellow?: boolean }) {
  return (
    <div className="flex items-start gap-3">
      <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full', yellow ? 'bg-[#eeff00]' : 'bg-[#f4f5f7]')}>
        <Icon src={icon} className="h-[15px] w-[15px]" />
      </span>
      <div>
        <p className="text-[14px] font-semibold text-[#070b19]">{title}</p>
        {line && <p className="mt-0.5 text-[13px] text-[#666666]">{line}</p>}
      </div>
    </div>
  );
}

// M-18.1: after a visit, their usual gap later
function NextCard({ visit, onOther, onOffered }: { visit: OwnerVisit; onOther: () => void; onOffered: (offer: OwnerVisit) => void }) {
  const toast = useToast();
  const name = firstName(visit.customer.name);
  const { suggestion, ready } = useSuggestedNext(visit);
  const [sending, setSending] = useState(false);

  async function send() {
    if (!suggestion) return;
    setSending(true);
    try {
      onOffered(await visitApi.offerNext(visit.id, { service: visit.service, staffId: visit.staffId, startsAt: suggestion }));
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
      setSending(false);
    }
  }

  return (
    <>
      <section className="relative overflow-hidden rounded-[22px] bg-[#070b19] p-[18px] text-white">
        <span aria-hidden="true" className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full border border-white/10 shadow-[0_0_0_28px_rgba(255,255,255,0.03)]" />
        <p className="relative flex items-center gap-2.5 text-[15px] font-semibold">
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#eeff00]">
            <Icon src={calendarAdd} className="h-[18px] w-[18px]" />
          </span>
          {copy.next.cardTitle(name)}
        </p>
        <p className="relative mt-3 text-[13px] text-[#ccd1db]">{copy.next.cardLine(gapWeeks(visit.customer.usualGapDays))}</p>
        {suggestion ? (
          <>
            <p className="font-head relative mt-1 text-[22px] leading-[33px] font-semibold">{dayTimeOf(suggestion)}</p>
            <p className="relative mt-1 text-[13px] text-[#ccd1db]">
              {copy.next.cardWhat(visit.service, visit.staffName)} · {copy.next.sameAsToday}
            </p>
          </>
        ) : (
          <p className="relative mt-2 text-[14px] text-white/80">{ready ? copy.next.noSuggestion : ' '}</p>
        )}
        <div className="relative mt-4 grid grid-cols-2 gap-2.5">
          <Button variant="outline" disabled={!suggestion} loading={sending} className="h-[46px] rounded-[16px] border-0 bg-[#eeff00] lg:h-[46px]" onClick={() => void send()}>
            <Icon src={share} />
            {copy.next.send(name)}
          </Button>
          <Button variant="outline" className="h-[46px] rounded-[16px] border-0 bg-white lg:h-[46px]" onClick={onOther}>
            <Icon src={calendarAdd} />
            {copy.next.other}
          </Button>
        </div>
      </section>
      <InfoNote>{copy.next.note(name)}</InfoNote>
    </>
  );
}

/** the bottom: the summary and the send button, pinned on phones, at the panel's foot on desktop */
function SendBar({ layout, title, line, action }: { layout: 'page' | 'drawer'; title: string; line: string; action: ReactNode }) {
  if (layout === 'page') return <BookingBar title={title} line={line} action={action} />;
  return (
    <div className="flex items-center gap-3 pb-1">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold text-[#070b19]">{title}</p>
        <p className="mt-0.5 truncate text-[12px] text-[#666666] italic">{line}</p>
      </div>
      {action}
    </div>
  );
}

// M-19.3
function MoveView({ visit, layout, onBack, onSent }: { visit: OwnerVisit; layout: 'page' | 'drawer'; onBack: () => void; onSent: (visit: OwnerVisit) => void }) {
  const toast = useToast();
  const name = firstName(visit.customer.name);
  const free = useFreeDays(visit.staffId, visit.minutes, visit.id);
  const [picked, setPicked] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function send() {
    if (!picked) return;
    setSending(true);
    try {
      onSent(await visitApi.proposeMove(visit.id, picked));
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
      setSending(false);
    }
  }

  return (
    <Shell
      layout={layout}
      back={copy.backVisit(name)}
      onBack={onBack}
      footer={
        <SendBar
          layout={layout}
          title={picked ? dayTimeOf(picked) : copy.move.pickOne}
          line={`${visit.service} with ${visit.staffName}`}
          action={
            <DarkButton disabled={!picked} loading={sending} onClick={() => void send()}>
              <Icon src={share} />
              {copy.move.send(name)}
            </DarkButton>
          }
        />
      }
    >
      <h1 tabIndex={-1} className="font-head text-[26px] leading-[34px] font-semibold text-[#070b19] outline-none">
        {copy.move.title(name)}
      </h1>
      <div className="flex items-center gap-2.5">
        <div className="flex-1 rounded-[16px] bg-[#f4f5f7] px-3.5 py-3">
          <p className="text-[12px] text-[#666666]">{copy.move.now}</p>
          <p className="mt-0.5 text-[14px] text-[#a6abb2]">{shortDayTimeOf(visit.startsAt)}</p>
        </div>
        <span aria-hidden="true" className="text-[#666666]">→</span>
        <div className={cn('flex-1 rounded-[16px] px-3.5 py-3', picked ? 'border-[1.5px] border-[#070b19] bg-[#faffcc]' : 'border border-dashed border-[#e2e4e9]')}>
          <p className="text-[12px] text-[#666666]">{copy.move.new}</p>
          <p className="mt-0.5 text-[14px] font-semibold text-[#070b19]">{picked ? shortDayTimeOf(picked) : '—'}</p>
        </div>
      </div>
      <FreeTimes load={free} selected={picked} onPick={setPicked} label={copy.move.freeTimes(visit.staffName)} exclude={visit.startsAt} />
      <InfoNote>{copy.move.note(name)}</InfoNote>
    </Shell>
  );
}

// M-18.2
function NextView({ visit, layout, onBack, onSent }: { visit: OwnerVisit; layout: 'page' | 'drawer'; onBack: () => void; onSent: (offer: OwnerVisit) => void }) {
  const toast = useToast();
  const name = firstName(visit.customer.name);
  const [services, setServices] = useState<{ name: string; minutes: number }[]>([]);
  const [people, setPeople] = useState<TeamPerson[]>([]);
  const [service, setService] = useState(visit.service);
  const [staffId, setStaffId] = useState<string | null>(visit.staffId);
  const [picked, setPicked] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const minutes = services.find((item) => item.name === service)?.minutes ?? visit.minutes;
  const free = useFreeDays(staffId, minutes);
  const person = people.find((item) => item.id === staffId);

  useEffect(() => {
    let cancelled = false;
    serviceApi
      .listServices()
      .then((list) => !cancelled && setServices(list.filter((item) => !item.pause).map((item) => ({ name: item.name, minutes: item.minutes }))))
      .catch(() => undefined);
    availabilityApi
      .listPeople()
      .then((list) => !cancelled && setPeople(list))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  // the last service first, even if it's no longer offered
  const serviceNames = [visit.service, ...services.map((item) => item.name).filter((item) => item !== visit.service)];

  async function send() {
    if (!picked) return;
    setSending(true);
    try {
      onSent(await visitApi.offerNext(visit.id, { service, staffId, startsAt: picked }));
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
      setSending(false);
    }
  }

  const chip = (on: boolean) =>
    cn(
      'h-9 rounded-full px-3.5 text-[13px] transition-colors focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none',
      on ? 'bg-[#070b19] font-semibold text-white' : 'border border-[#e2e4e9] font-medium text-[#666666] hover:border-[#070b19]',
    );

  return (
    <Shell
      layout={layout}
      back={copy.backVisit(name)}
      onBack={onBack}
      footer={
        <SendBar
          layout={layout}
          title={picked ? dayTimeOf(picked) : copy.move.pickOne}
          line={`${service} with ${person?.name ?? copy.next.anyone}`}
          action={
            <DarkButton disabled={!picked} loading={sending} onClick={() => void send()}>
              <Icon src={share} />
              {copy.next.send(name)}
            </DarkButton>
          }
        />
      }
    >
      <h1 tabIndex={-1} className="font-head text-[26px] leading-[34px] font-semibold text-[#070b19] outline-none">
        {copy.next.title(name)}
      </h1>
      <section className="flex flex-col gap-2.5">
        <div className="flex justify-between text-[13px] font-medium text-[#666666]">
          <h2>{copy.next.service}</h2>
          <span>{copy.next.sameAsLast}</span>
        </div>
        <div role="radiogroup" aria-label={copy.next.service} className="flex flex-wrap gap-2">
          {serviceNames.map((item) => (
            <button key={item} type="button" role="radio" aria-checked={item === service} onClick={() => (setService(item), setPicked(null))} className={chip(item === service)}>
              {item}
            </button>
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-2.5">
        <h2 className="text-[13px] font-medium text-[#666666]">{copy.next.with}</h2>
        <div role="radiogroup" aria-label={copy.next.with} className="flex flex-wrap gap-2">
          {people.map((item) => (
            <button key={item.id} type="button" role="radio" aria-checked={item.id === staffId} onClick={() => (setStaffId(item.id), setPicked(null))} className={chip(item.id === staffId)}>
              {item.name}
            </button>
          ))}
          <button type="button" role="radio" aria-checked={staffId === null} onClick={() => (setStaffId(null), setPicked(null))} className={chip(staffId === null)}>
            {copy.next.anyone}
          </button>
        </div>
      </section>
      <FreeTimes load={free} selected={picked} onPick={setPicked} label={person ? copy.move.freeTimes(person.name) : copy.move.anyoneFree} />
      <InfoNote>{copy.next.pageNote(name)}</InfoNote>
    </Shell>
  );
}

// M-18.3
function SentView({ offer, layout, onDone }: { offer: OwnerVisit; layout: 'page' | 'drawer'; onDone: () => void }) {
  const name = firstName(offer.customer.name);
  return (
    <div className={cn('font-body flex flex-col items-center gap-5 text-center', layout === 'page' ? 'animate-step pt-8 pb-32' : 'min-h-full px-7 pt-12 pb-6')}>
      <img src={sentArt} alt="" className="h-40 w-[220px]" />
      <div>
        <h1 tabIndex={-1} className="font-head text-[26px] leading-[34px] font-semibold text-[#070b19] outline-none">
          {copy.sent.title(name)}
        </h1>
        <p className="mt-2 text-[14px] leading-5 text-[#666666]">{copy.sent.line}</p>
      </div>
      <div className="flex w-full items-center gap-3 rounded-[24px] bg-white px-[18px] py-3.5 text-left shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
        <Avatar name={offer.customer.name} className="h-10 w-10 text-[15px]" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-[#070b19]">{offer.customer.name}</p>
          <p className="mt-[3px] truncate text-[13px] text-[#666666]">
            {dayTimeOf(offer.startsAt)} · {offer.service}
          </p>
        </div>
        <span className="rounded-full bg-[#eeff00] px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#070b19]">{copy.sent.waiting}</span>
      </div>
      <InfoNote className="self-start text-left">{copy.sent.note(name)}</InfoNote>
      <DarkButton fullWidth className={cn(layout === 'page' && 'max-lg:fixed max-lg:inset-x-5 max-lg:bottom-[calc(1rem+env(safe-area-inset-bottom))] max-lg:w-auto')} onClick={onDone}>
        <Icon src={checkCircle} />
        {copy.sent.done}
      </DarkButton>
    </div>
  );
}
