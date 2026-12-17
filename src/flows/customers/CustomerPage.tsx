import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon, type ButtonIconName } from '@/components/ui/ButtonIcon';
import { SearchField } from '@/components/ui/SearchField';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { customerCopy } from '@/data/customerCopy';
import { listCopy } from '@/data/listCopy';
import { useServerList } from '@/hooks/usePagedList';
import { cn } from '@/lib/cn';
import { formatPhoneForDisplay } from '@/lib/phone';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { AuthApiError } from '@/services/authTypes';
import { customerApi, type ConsentEvent, type ConsentMethod, type Customer, type CustomerDetail } from '@/services/customerApi';
import { RoundButton } from '../calendar/CalendarControls';
import { whatsAppLink } from '../calendar/visitRules';
import { HowDialog, WithdrawDialog } from './ConsentDialogs';
import { Avatar, ConsentPill, CustomerRows, SectionLabel, SwitchRow } from './CustomerParts';
import { firstName, shortDay, sinceMonth, stamp, visitDay } from './customerRules';
import { LoadFailed } from './LoadFailed';
import arrowRight from '@/assets/icons/arrow-right.svg';
import blockDanger from '@/assets/icons/block-danger.svg';
import edit from '@/assets/icons/edit.svg';
import lock from '@/assets/icons/lock.svg';

const copy = customerCopy.person;

type Load = { status: 'loading' } | { status: 'failed' } | { status: 'not-found' } | { status: 'ready'; customer: CustomerDetail };

// M-38.2 to 38.5 and 38.9: one customer. desktop keeps the list beside them
export function CustomerPage() {
  const { business } = useAppData();
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  return <OwnerCustomerPage />;
}

function OwnerCustomerPage() {
  const { customerId = '' } = useParams();
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const [changes, setChanges] = useState(0);

  return (
    <div className="animate-step flex flex-col">
      <BackLink label={copy.back} onClick={() => navigate('/app/customers')} className="lg:mb-5 lg:mt-2" />
      <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[380px_minmax(0,1fr)]">
        {desktop && <SideList selectedId={customerId} changes={changes} />}
        <Person key={customerId} id={customerId} onChanged={() => setChanges((count) => count + 1)} />
      </div>
    </div>
  );
}

/** `changes` goes up when someone's consent changed, so their row follows */
function SideList({ selectedId, changes }: { selectedId: string; changes: number }) {
  const list = useServerList<Customer>((input) => customerApi.listCustomers({ ...input, filter: 'all' }), String(changes));
  return (
    <aside className="flex flex-col gap-1.5 rounded-[20px] border border-[#dce2eb] bg-white p-3">
      <SearchField value={list.query} onChange={list.setQuery} label={customerCopy.list.search} />
      <CustomerRows
        list={list}
        empty={customerCopy.list.empty.all}
        className="gap-1.5"
        pagerClassName="mt-2"
        renderRow={(customer) => {
          const selected = customer.id === selectedId;
          return (
            <Link
              to={`/app/customers/view/${customer.id}`}
              replace
              aria-current={selected ? 'true' : undefined}
              className={cn(
                'font-body flex min-h-[54px] items-center gap-2.5 rounded-[12px] px-2.5 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]',
                selected ? 'bg-[#f6ff99]' : 'hover:bg-[#fdffe3]',
              )}
            >
              <Avatar name={customer.name} className="h-[34px] w-[34px] text-[13.6px]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold leading-[17px] text-[#070b19]">{customer.name}</span>
                <span className="mt-px block text-[12px] leading-[15px] text-[#4c5b73]">{customer.lastVisitAt ? visitDay(customer.lastVisitAt) : customerCopy.list.noVisits}</span>
              </span>
              <ConsentPill agreed={customer.consent !== null} />
            </Link>
          );
        }}
      />
    </aside>
  );
}

function Person({ id, onChanged }: { id: string; onChanged: () => void }) {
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
          onChange={(customer) => {
            setLoad({ status: 'ready', customer });
            onChanged();
          }}
        />
      </SkeletonReveal>
    );
  }
  return <section className="min-w-0 lg:rounded-[20px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-7">{body}</section>;
}

function PersonDetail({ customer, onChange }: { customer: CustomerDetail; onChange: (customer: CustomerDetail) => void }) {
  const { business } = useAppData();
  const toast = useToast();
  const [dialog, setDialog] = useState<'how' | 'withdraw' | null>(null);
  const [saving, setSaving] = useState(false);
  const name = firstName(customer.name);
  const { consent, withdrewAt } = customer;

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

  return (
    <div className="flex flex-col gap-3.5 lg:gap-[18px]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Avatar name={customer.name} className="h-16 w-16 text-[25.6px] lg:h-[72px] lg:w-[72px] lg:text-[28.8px]" />
        <AuthHeading
          title={customer.name}
          mobileDescription={phone}
          description={copy.since(phone, sinceMonth(customer.addedAt))}
          className="mb-0 min-w-0 flex-1 lg:mb-0 lg:[&_h1]:text-[28px] [&>p]:mt-0.5"
        />
        <div className="hidden gap-2 lg:flex">
          <Button variant="outline" className="lg:h-10" onClick={message}>
            <ButtonIcon name="share" />
            {copy.message}
          </Button>
          {/* DESIGN-PENDING: booking for a customer and editing them have no screens yet */}
          <Button variant="outline" className="lg:h-10">
            <ButtonIcon name="calendar" />
            {copy.book}
          </Button>
          <RoundButton icon={edit} label={copy.edit} className="h-10 w-10" />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 lg:hidden">
        <QuickAction icon="share" label={copy.message} onClick={message} />
        <QuickAction icon="calendar" label={copy.book} />
        <QuickAction icon="edit" label={copy.edit} />
      </div>

      <div className="grid items-start gap-3.5 xl:grid-cols-2 xl:gap-5">
        <div className="flex flex-col gap-3">
          <SectionLabel>{copy.marketing}</SectionLabel>
          <SwitchRow
            title={copy.switchTitle}
            description={consent ? copy.switchOn(consent.method, shortDay(consent.agreedAt)) : withdrewAt ? copy.switchWithdrew(shortDay(withdrewAt)) : copy.switchOff(name)}
            checked={consent !== null}
            disabled={saving}
            onChange={(on) => setDialog(on ? 'how' : 'withdraw')}
          />
          {!consent && withdrewAt && (
            <p className="font-body flex items-center gap-2.5 rounded-[14px] bg-[#edf1f6] px-3.5 py-3 text-[13px] font-medium leading-4 text-[#070b19]">
              <img src={lock} alt="" aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
              {copy.leftOut(name)}
            </p>
          )}
          {customer.history.length > 0 ? <History events={customer.history} /> : <p className="font-body text-[13px] leading-4 text-[#4c5b73]">{copy.hint(name)}</p>}
          {consent && (
            <button
              type="button"
              disabled={saving}
              onClick={() => setDialog('withdraw')}
              className="font-body flex items-center gap-2 self-start rounded text-left text-[14px] font-semibold leading-[17px] text-[#bf2626] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#bf2626] focus-visible:ring-offset-2"
            >
              <img src={blockDanger} alt="" aria-hidden="true" className="h-4 w-4" />
              {copy.changedMind(name)}
            </button>
          )}
        </div>

        <div className="flex flex-col gap-2.5">
          <SectionLabel>{copy.visits}</SectionLabel>
          {customer.visits.length === 0 ? (
            <p className="font-body text-[14px] text-[#4c5b73]">{copy.noVisits}</p>
          ) : (
            // DESIGN-PENDING: the arrow is in the design, but a past visit has no screen to open yet
            <ul className="flex flex-col gap-2">
              {customer.visits.map((visit) => (
                <li key={visit.id} className="font-body flex min-h-[58px] items-center gap-2.5 rounded-[14px] px-3.5 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold leading-[17px] text-[#070b19]">{visitDay(visit.startsAt)}</span>
                    <span className="mt-0.5 block truncate text-[12px] leading-[15px] text-[#4c5b73]">{copy.visitWith(visit.service, visit.staffName)}</span>
                  </span>
                  <img src={arrowRight} alt="" aria-hidden="true" className="h-4 w-4" />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <HowDialog open={dialog === 'how'} name={name} recordedBy={business.ownerName} saving={saving} onSave={(method) => void record(method)} onClose={() => setDialog(null)} />
      <WithdrawDialog open={dialog === 'withdraw'} name={name} saving={saving} onConfirm={(method) => void withdraw(method)} onClose={() => setDialog(null)} />
    </div>
  );
}

function QuickAction({ icon, label, onClick }: { icon: ButtonIconName; label: string; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="font-body flex h-[66px] flex-col items-center justify-center gap-1.5 rounded-[16px] bg-white text-[13px] font-semibold text-[#070b19] transition active:scale-95 active:bg-[#fdffe3] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]"
    >
      <ButtonIcon name={icon} />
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
