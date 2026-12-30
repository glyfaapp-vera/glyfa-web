import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { customerCopy, customerProfileCopy as profile } from '@/data/customerCopy';
import { listCopy } from '@/data/listCopy';
import { cn } from '@/lib/cn';
import { formatDayKey, formatLagosDayTime, lagosDateKey } from '@/lib/lagosTime';
import { formatPhoneForDisplay } from '@/lib/phone';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { AuthApiError } from '@/services/authTypes';
import { customerApi, type ConsentEvent, type ConsentMethod, type CustomerDetail, type CustomerVisit } from '@/services/customerApi';
import { whatsAppLink } from '../calendar/visitRules';
import { formatNaira } from '../services/serviceRules';
import { HowDialog, WithdrawDialog } from './ConsentDialogs';
import { messageCopy } from '@/data/messageCopy';
import { messageApi, type CustomerPrefs } from '@/services/messageApi';
import { CustomerMessages } from '../messages/SentMessages';
import chatIcon from '@/assets/icons/solar-chat-round-dots.svg';
import { InfoNote } from '../customerBooking/BookingParts';
import { CustomerList } from './CustomerList';
import { Avatar, SectionLabel, SwitchRow } from './CustomerParts';
import { firstName, gapText, shortDay, sinceMonthYear, stamp } from './customerRules';
import { LoadFailed } from './LoadFailed';
import blockDanger from '@/assets/icons/block-danger.svg';
import lock from '@/assets/icons/lock.svg';
import calendarAdd from '@/assets/icons/solar-calendar-add.svg';
import chat from '@/assets/icons/solar-chat-round-dots.svg';
import smartphone from '@/assets/icons/solar-smartphone.svg';

const copy = customerCopy.person;

type Load = { status: 'loading' } | { status: 'failed' } | { status: 'not-found' } | { status: 'ready'; customer: CustomerDetail };

// M-06.3 (with M-38's consent kept below the visits): one customer. desktop shows the list beside them
export function CustomerPage() {
  const { business } = useAppData();
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  return <OwnerCustomerPage />;
}

function OwnerCustomerPage() {
  const { customerId = '', view } = useParams();
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const person = <Person key={customerId} id={customerId} onChanged={() => undefined} onMessages={desktop ? () => navigate(`/app/customers/view/${customerId}/messages`) : undefined} />;

  if (view !== undefined && view !== 'messages') return <Navigate to={`/app/customers/view/${customerId}`} replace />;
  // X-05.2 desktop: the profile beside what was sent to them, opened from the panel
  if (view === 'messages') {
    return (
      <div className="animate-step font-body flex flex-col gap-[18px] pb-28 lg:pb-0">
        <BackLink label={copy.back} onClick={() => navigate(desktop ? `/app/customers/view/${customerId}` : '/app/customers')} />
        <div className="flex flex-col gap-7 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
          {desktop && <Person key={customerId} id={customerId} onChanged={() => undefined} />}
          <section className="flex min-w-0 flex-col gap-5">
            <CustomerMessages customerId={customerId} />
          </section>
        </div>
      </div>
    );
  }

  // M-06.1 desktop: the table, with the open customer on the right
  if (desktop) return <CustomerList selectedId={customerId} panel={person} onImport={() => navigate('/app/customers/import')} onMarketingList={() => navigate('/app/customers/export')} />;
  return (
    <div className="animate-step flex flex-col gap-[18px] pb-28">
      <BackLink label={copy.back} onClick={() => navigate('/app/customers')} />
      {person}
    </div>
  );
}

function Person({ id, onChanged, onMessages }: { id: string; onChanged: () => void; onMessages?: () => void }) {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const { showSkeleton, showContent } = useSkeletonTiming(load.status === 'loading');

  const fetchCustomer = useCallback(
    async (isCancelled: () => boolean = () => false) => {
      setLoad({ status: 'loading' });
      try {
        const customer = await customerApi.getCustomer(id);
        if (!isCancelled()) setLoad({ status: 'ready', customer });
      } catch (error) {
        if (!isCancelled()) setLoad({ status: error instanceof AuthApiError && error.code === 'not-found' ? 'not-found' : 'failed' });
      }
    },
    [id],
  );

  useEffect(() => {
    let cancelled = false;
    void fetchCustomer(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [fetchCustomer]);

  let body: ReactNode = null;
  if (load.status === 'failed') body = <LoadFailed message={copy.loadFailed} retryLabel={listCopy.retry} onRetry={() => void fetchCustomer()} />;
  else if (load.status === 'not-found') body = <p className="font-body text-[14px] text-[#4c5b73]">{copy.notFound}</p>;
  else if (load.status === 'loading' || !showContent) body = showSkeleton ? <ListRowsSkeleton rows={4} withPill={false} /> : null;
  else {
    body = (
      <SkeletonReveal>
        <PersonDetail
          customer={load.customer}
          onMessages={onMessages}
          onChange={(customer) => {
            setLoad({ status: 'ready', customer });
            onChanged();
          }}
        />
      </SkeletonReveal>
    );
  }
  return <section className="font-body min-w-0 lg:rounded-[24px] lg:bg-white lg:p-6">{body}</section>;
}

function PersonDetail({ customer, onChange, onMessages }: { customer: CustomerDetail; onChange: (customer: CustomerDetail) => void; onMessages?: () => void }) {
  const { business } = useAppData();
  const navigate = useNavigate();
  const toast = useToast();
  const [dialog, setDialog] = useState<'how' | 'withdraw' | null>(null);
  const [saving, setSaving] = useState(false);
  const name = firstName(customer.name);
  const { consent, withdrewAt } = customer;
  // X-05: once the customer chose how to hear from the business, their choice replaces the switch
  const [prefs, setPrefs] = useState<CustomerPrefs | null | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    messageApi.getCustomerPrefs(customer.id).then(
      (found) => !cancelled && setPrefs(found),
      () => !cancelled && setPrefs(null),
    );
    return () => {
      cancelled = true;
    };
  }, [customer.id]);

  async function run(change: () => Promise<CustomerDetail>, done?: string) {
    setSaving(true);
    try {
      const next = await change();
      onChange(next);
      setDialog(null);
      const eventId = next.history[0]?.id;
      if (done && eventId) {
        const undo = customerApi.undoConsent;
        toast({
          title: done,
          topic: `consent-${customer.id}`,
          ...(undo && { action: { label: copy.undo, onClick: () => void run(() => undo(customer.id, eventId)) } }),
        });
      }
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  const record = (method: ConsentMethod) => run(() => customerApi.recordConsent(customer.id, method), copy.saved(name));
  const withdraw = (method: ConsentMethod) => run(() => customerApi.withdrawConsent(customer.id, method), copy.withdrawn(name));
  const message = () => window.open(whatsAppLink(customer.phone), '_blank', 'noopener');
  const phone = formatPhoneForDisplay(customer.phone);

  const call = () => (window.location.href = `tel:${customer.phone}`);
  const gap = customer.usualGapDays === null ? '—' : gapText(customer.usualGapDays);

  return (
    <div className="flex flex-col gap-[18px]">
      <div className="flex items-center gap-3.5">
        <Avatar name={customer.name} photo={customer.photoUrl} className="h-14 w-14 text-[20px]" />
        <div className="min-w-0 flex-1">
          <h1 tabIndex={-1} className="font-head truncate text-[22px] leading-[33px] font-semibold text-[#070b19] outline-none">
            {customer.name}
          </h1>
          <p className="mt-0.5 text-[13px] text-[#666666]">{profile.since(phone, sinceMonthYear(customer.addedAt))}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {/* TODO(design): booking for a customer is M-18.2; until it's built, Book opens the calendar */}
        <QuickAction icon={calendarAdd} label={profile.book} tone="yellow" onClick={() => navigate('/app/calendar')} />
        <QuickAction icon={chat} label={profile.message} onClick={message} />
        <QuickAction icon={smartphone} label={profile.call} onClick={call} />
      </div>

      <div className="relative grid grid-cols-3 overflow-hidden rounded-[22px] bg-[#070b19] p-[18px] text-white">
        <span aria-hidden="true" className="pointer-events-none absolute -top-[150px] left-[200px] h-[260px] w-[260px] rounded-full border border-white/10 shadow-[0_0_0_30px_rgba(255,255,255,0.03)]" />
        <Stat value={customer.visitCount === null ? '—' : String(customer.visitCount)} label={profile.visits} />
        <Stat value={customer.spent === null ? '—' : formatNaira(customer.spent)} label={profile.spent} />
        <Stat value={gap} label={profile.gap} />
      </div>

      <Visits visits={customer.visits} />

      {customer.note && (
        <div className="rounded-[20px] bg-[#f4f5f7] px-4 py-3.5">
          <p className="text-[13px] font-medium text-[#666666]">{profile.note}</p>
          <p className="mt-1 text-[14px] text-[#070b19]">{customer.note}</p>
        </div>
      )}

      {prefs && <ReachPrefs name={name} prefs={prefs} />}
      {onMessages && (
        // desktop's way to X-05.2's messages, beside M-06.1's table (the user's choice, 2026-12-29)
        <button type="button" onClick={onMessages} className="flex items-center gap-2 self-start rounded-[8px] text-[14px] font-semibold text-[#0e7c86] underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none">
          <img src={chatIcon} alt="" aria-hidden="true" className="h-4 w-4" />
          {messageCopy.sent.link(name)}
        </button>
      )}

      {/* M-38's consent, kept on the customer's page (the user's choice, 2026-12-28), until they choose themselves */}
      <div className={cn('flex flex-col gap-3', prefs !== null && 'hidden')}>
        <SectionLabel>{copy.marketing}</SectionLabel>
        <SwitchRow
          title={copy.switchTitle}
          description={consent ? copy.switchOn(consent.method, shortDay(consent.agreedAt)) : withdrewAt ? copy.switchWithdrew(shortDay(withdrewAt)) : copy.switchOff(name)}
          checked={consent !== null}
          disabled={saving}
          onChange={(on) => setDialog(on ? 'how' : 'withdraw')}
        />
        {!consent && withdrewAt && (
          <p className="flex items-center gap-2.5 rounded-[14px] bg-[#edf1f6] px-3.5 py-3 text-[13px] leading-4 font-medium text-[#070b19]">
            <img src={lock} alt="" aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
            {copy.leftOut(name)}
          </p>
        )}
        {customer.history.length > 0 ? <History events={customer.history} /> : <p className="text-[13px] leading-4 text-[#4c5b73]">{copy.hint(name)}</p>}
        {consent && (
          <button
            type="button"
            disabled={saving}
            onClick={() => setDialog('withdraw')}
            className="flex items-center gap-2 self-start rounded text-left text-[14px] leading-[17px] font-semibold text-[#bf2626] underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-[#bf2626] focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <img src={blockDanger} alt="" aria-hidden="true" className="h-4 w-4" />
            {copy.changedMind(name)}
          </button>
        )}
      </div>

      <HowDialog open={dialog === 'how'} name={name} recordedBy={business.ownerName} saving={saving} onSave={(method) => void record(method)} onClose={() => setDialog(null)} />
      <WithdrawDialog open={dialog === 'withdraw'} name={name} saving={saving} onConfirm={(method) => void withdraw(method)} onClose={() => setDialog(null)} />
    </div>
  );
}

// X-05.2: what the customer chose, read-only
function ReachPrefs({ name, prefs }: { name: string; prefs: CustomerPrefs }) {
  const m = messageCopy.prefs;
  const pill = (text: string, off = false) => (
    <span className={cn('rounded-full px-2.5 py-1 text-[12px] leading-[15px] font-semibold', off ? 'bg-[#fceded] text-[#d63030]' : 'bg-[#f4f5f7] text-[#070b19]')}>{text}</span>
  );
  return (
    <div className="flex flex-col gap-3 motion-safe:animate-step">
      <div className="flex items-center justify-between gap-3">
        <SectionLabel>{m.label(name)}</SectionLabel>
        <span className="shrink-0 text-[12px] text-[#666666] italic">{m.setBy(name)}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {pill(prefs.channel === 'whatsapp' ? m.whatsapp : m.sms)}
        {pill(prefs.reminders ? m.remindersOn : m.remindersOff, !prefs.reminders)}
        {pill(prefs.offers ? m.offersOn : m.offersOff, !prefs.offers)}
      </div>
      <dl className="overflow-hidden rounded-[24px] bg-white text-[14px] shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
        {prefs.last && (
          <div className="flex items-center justify-between gap-4 border-b border-[#e2e4e9] px-4 py-[13px]">
            <dt className="text-[#666666]">{m.lastMessage}</dt>
            <dd className="text-right font-semibold text-[#070b19]">{m.lastValue(m.lastKind[prefs.last.kind], messageCopy.sent.status[prefs.last.status])}</dd>
          </div>
        )}
        <div className="flex items-center justify-between gap-4 px-4 py-[13px]">
          <dt className="text-[#666666]">{m.offers}</dt>
          <dd className="text-right font-semibold text-[#070b19]">{prefs.offers ? m.offersAllowed : prefs.offersOffAt ? m.offersTurnedOff(shortDay(prefs.offersOffAt)) : m.offersOff}</dd>
        </div>
      </dl>
      <InfoNote>{m.note(name, prefs.offers)}</InfoNote>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="relative min-w-0">
      <p className="truncate text-[20px] leading-[30px] font-semibold lg:text-[18px]">{value}</p>
      <p className="mt-[3px] text-[12px] text-[#ccd1db]">{label}</p>
    </div>
  );
}

const SHOWN = 2;

function Visits({ visits }: { visits: CustomerVisit[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? visits : visits.slice(0, SHOWN);
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between text-[13px]">
        <SectionLabel>{profile.visitsTitle}</SectionLabel>
        {visits.length > SHOWN && (
          <button type="button" onClick={() => setAll(!all)} className="rounded font-semibold text-[#070b19] hover:underline focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none">
            {all ? profile.showFewer : profile.seeAll(visits.length)}
          </button>
        )}
      </div>
      {visits.length === 0 ? (
        <p className="text-[14px] text-[#666666]">{profile.noVisits}</p>
      ) : (
        <ul className="overflow-hidden rounded-[24px] bg-white shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
          {shown.map((visit, index) => (
            <li key={visit.id} className={cn('flex items-center gap-3 px-4 py-3', index > 0 && 'border-t border-[#e2e4e9]')}>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-[#070b19]">{visit.status === 'upcoming' ? formatLagosDayTime(visit.startsAt) : formatDayKey(lagosDateKey(visit.startsAt))}</span>
                <span className="mt-0.5 block truncate text-[13px] text-[#666666]">{profile.visitLine(visit.service, visit.staffName)}</span>
              </span>
              <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#070b19]', visit.status === 'upcoming' ? 'bg-[#eeff00]' : 'bg-[#f4f5f7]')}>
                {visit.status === 'upcoming' ? profile.upcoming : profile.done}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function QuickAction({ icon, label, tone = 'grey', onClick }: { icon: string; label: string; tone?: 'yellow' | 'grey'; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex h-[68px] flex-col items-center justify-center gap-1.5 rounded-[18px] text-[13px] font-semibold text-[#070b19] transition active:scale-95 motion-reduce:active:scale-100 focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none',
        tone === 'yellow' ? 'bg-[#eeff00] hover:bg-[#e2f200]' : 'bg-[#f4f5f7] hover:bg-[#eceef1]',
      )}
    >
      <img src={icon} alt="" aria-hidden="true" className="h-[22px] w-[22px]" />
      {label}
    </button>
  );
}

function History({ events }: { events: ConsentEvent[] }) {
  return (
    <ul aria-label={copy.history} className="font-body rounded-[16px] border border-[#dce2eb] px-4 py-1">
      {events.map((event) => (
        <li key={event.id} className="flex gap-3 py-2.5">
          <span aria-hidden="true" className={cn('mt-1 h-2.5 w-2.5 shrink-0 rounded-full', event.kind === 'agreed' ? 'bg-[#147a3d]' : 'bg-[#4c5b73]')} />
          <span>
            <span className="block text-[14px] font-semibold leading-[17px] text-[#070b19]">{event.kind === 'agreed' ? copy.agreed(event.method) : copy.withdrew}</span>
            <span className="mt-0.5 block text-[12px] leading-[15px] text-[#4c5b73]">{copy.recorded(stamp(event.at), event.recordedBy)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
