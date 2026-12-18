import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { CountUp } from '@/components/effects/CountUp';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { commissionCopy } from '@/data/commissionCopy';
import { cn } from '@/lib/cn';
import { commissionApi, type CommissionPerson, type CommissionService, type CommissionSettings, type ServiceMargins } from '@/services/commissionApi';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { formatNaira } from '../services/serviceRules';
import { DarkChoices, Initial, SplitRing } from './CommissionParts';
import { earns, formatMargin, formatRate, marginFor, rateKind, serviceRate } from './commissionRules';
import { BackButton } from './PersonRatePage';
import infoMuted from '@/assets/icons/solar-info-muted.svg';

const copy = commissionCopy.margins;
const list = commissionCopy.list;

// M-36.6. owner only
export function MarginsPage() {
  const { business } = useAppData();
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  return <OwnerMarginsPage />;
}

function OwnerMarginsPage() {
  const navigate = useNavigate();
  const { state, retry, showSkeleton, showContent } = useLoad<CommissionSettings>(() => commissionApi.getCommission());
  const [picked, setPicked] = useState<string | null>(null);
  const totals = commissionApi.hasTotals;

  // every service someone does, once
  const services = new Map<string, CommissionService>();
  if (state.status === 'ready') for (const person of state.data.people) for (const service of person.services) services.set(service.id, service);
  const options = [...services.keys()];
  const serviceId = picked && services.has(picked) ? picked : (options[0] ?? null);
  const service = serviceId ? services.get(serviceId) : undefined;

  return (
    <div className="animate-step flex flex-col gap-[22px] lg:pt-2">
      <BackButton label={copy.back} onClick={() => navigate('/app/commission')} />
      <div>
        <h1 className="font-head text-[24px] font-semibold leading-9 text-[#070b19] lg:text-[32px] lg:leading-[48px]">{copy.title}</h1>
        <p className="font-body mt-1.5 text-[14px] leading-[17px] text-[#666666] lg:text-[15px]">{totals ? copy.description : copy.descriptionNow}</p>
      </div>
      {state.status === 'failed' ? (
        <LoadFailed message={list.loadFailed} retryLabel={list.retry} onRetry={retry} />
      ) : state.status === 'loading' || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={3} withPill={false} />
      ) : service ? (
        <SkeletonReveal className="flex flex-col gap-[22px]">
          {totals && <Totals service={service} />}
          <Breakdown key={service.id} settings={state.data} service={service} options={options.length > 1 ? <DarkChoices label={copy.pick} options={options} value={serviceId} format={(id) => services.get(id)?.name ?? ''} onChange={setPicked} /> : null} />
        </SkeletonReveal>
      ) : (
        <p className="font-body text-[14px] text-[#666666]">{copy.empty}</p>
      )}
    </div>
  );
}

function Totals({ service }: { service: CommissionService }) {
  const [totals, setTotals] = useState<ServiceMargins | null>(null);
  // the rest of the page works without them
  useEffect(() => {
    let cancelled = false;
    setTotals(null);
    commissionApi.getServiceMargins(service.id).then(
      (next) => !cancelled && setTotals(next),
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [service.id]);

  const box = 'font-body flex min-h-[85px] flex-col justify-center rounded-[22px] p-[18px] lg:min-h-[100px] lg:rounded-[24px] lg:p-6';
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] lg:gap-5">
      <div className={cn(box, 'bg-[#070b19] text-white')}>
        <p className="text-[13px] font-medium text-white/60">{copy.yourMargin}</p>
        <p className="mt-1.5 text-[22px] font-semibold leading-[27px] lg:text-[28px] lg:leading-9">{totals ? <CountUp value={totals.margin} format={formatMargin} duration={900} /> : '·'}</p>
      </div>
      <div className={cn(box, 'bg-[#f6ff99] text-[#070b19]')}>
        <p className="text-[13px] font-medium text-[#666666]">{copy.commissionPaid}</p>
        <p className="mt-1.5 text-[22px] font-semibold leading-[27px] lg:text-[28px] lg:leading-9">{totals ? <CountUp value={totals.commissionPaid} format={formatNaira} duration={900} /> : '·'}</p>
      </div>
      <div className={cn(box, 'hidden bg-white text-[#070b19] lg:flex')}>
        <p className="text-[13px] font-medium text-[#666666]">{copy.visitsLabel}</p>
        <p className="mt-1.5 text-[28px] font-semibold leading-9">{totals ? <CountUp value={totals.visits} format={String} duration={900} /> : '·'}</p>
      </div>
    </div>
  );
}

function Breakdown({ settings, service, options }: { settings: CommissionSettings; service: CommissionService; options: ReactNode }) {
  const rows = settings.people
    .filter((person) => person.role === 'owner' || person.services.some((item) => item.id === service.id))
    .map((person) => ({ person, margin: marginFor(person, service, settings.defaultPercent) }))
    .sort((a, b) => Number(b.person.role === 'owner') - Number(a.person.role === 'owner') || b.margin - a.margin);
  // the ring shows one person: the first who earns commission, or whoever is picked
  const [who, setWho] = useState<string | null>(null);
  const shown = rows.find((row) => row.person.memberId === who) ?? rows.find((row) => row.person.role === 'staff') ?? rows[0];
  if (!shown) return null;
  const { person } = shown;
  const label = (row: { person: CommissionPerson }) => (row.person.role === 'owner' ? list.you(row.person.name) : copy.person(row.person.name, formatRate(rateKind(row.person), serviceRate(row.person, service.id, settings.defaultPercent))));
  const commission = person.role === 'owner' ? 0 : earns(rateKind(person), serviceRate(person, service.id, settings.defaultPercent), service.price);

  return (
    <div className="grid items-start gap-[22px] lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-5">
      <div className="flex flex-col gap-[22px] lg:rounded-[24px] lg:bg-white lg:p-6">
        <div className="flex flex-col gap-[22px] lg:flex-row-reverse lg:items-center lg:justify-between lg:gap-4">
          {options}
          <h2 className="font-body hidden text-[15px] font-semibold text-[#070b19] lg:block">{copy.oneVisit(service.name, person.role === 'owner' ? list.you(person.name) : person.name)}</h2>
        </div>
        <SplitRing
          total={service.price}
          caption={copy.withName(person.role === 'owner' ? list.you(person.name) : person.name)}
          className="lg:p-0"
          materials={{ label: copy.materials, amount: service.materials }}
          commission={{ label: person.role === 'owner' ? copy.noCommission(list.you(person.name)) : copy.person(person.name, formatRate(rateKind(person), serviceRate(person, service.id, settings.defaultPercent))), amount: commission }}
          margin={{ label: copy.yourMargin, amount: shown.margin }}
        />
      </div>
      <div className="flex flex-col gap-3">
        <ul className="font-body overflow-hidden rounded-[24px] bg-white">
          {rows.map((row) => {
            const on = row === shown;
            return (
              <li key={row.person.memberId}>
                <button type="button" aria-pressed={on} onClick={() => setWho(row.person.memberId)} className={cn('flex min-h-[61px] w-full items-center gap-3 px-[18px] py-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#070b19]', on ? 'bg-[#fdffe3]' : 'hover:bg-[#fdffe3]')}>
                  <Initial name={row.person.name} yellow={row.person.role === 'owner'} className="h-8 w-8 text-[12px]" />
                  <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-[#070b19]">{label(row)}</span>
                  <span className={cn('text-[14px] font-semibold', row.margin < 0 ? 'text-[#bf2626]' : 'text-[#070b19]')}>{formatMargin(row.margin)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="font-body flex gap-2.5 text-[13px] italic leading-4 text-[#666666]">
          <img src={infoMuted} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
          {copy.perVisit(service.name)}
        </p>
      </div>
    </div>
  );
}
