import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { CountUp } from '@/components/effects/CountUp';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { commissionCopy } from '@/data/commissionCopy';
import { cn } from '@/lib/cn';
import { commissionApi, type CommissionService, type CommissionSettings, type ServiceMargins } from '@/services/commissionApi';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { formatNaira } from '../services/serviceRules';
import { formatMargin, formatRate, marginFor, rateKind, serviceRate } from './commissionRules';
import { RateChips } from './RateParts';

const copy = commissionCopy.margins;
const list = commissionCopy.list;

// M-36.5. owner only
export function MarginsPage() {
  const { business } = useAppData();
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  return <OwnerMarginsPage />;
}

function OwnerMarginsPage() {
  const navigate = useNavigate();
  const { state, retry, showSkeleton, showContent } = useLoad<CommissionSettings>(() => commissionApi.getCommission());
  const totals = commissionApi.hasTotals;
  const [picked, setPicked] = useState<string | null>(null);

  // every service someone does, once
  const services = new Map<string, CommissionService>();
  if (state.status === 'ready') for (const person of state.data.people) for (const service of person.services) services.set(service.id, service);
  const options = [...services.keys()];
  const serviceId = picked ?? options[0] ?? null;
  const service = serviceId ? services.get(serviceId) : undefined;

  return (
    <div className="animate-step flex flex-col lg:pt-2">
      <BackLink label={copy.back} onClick={() => navigate('/app/commission')} className="lg:mb-5" />
      <div className="mb-4 flex flex-col gap-3 lg:mb-5 lg:flex-row lg:items-center lg:justify-between">
        <AuthHeading title={copy.title} description={totals ? copy.description : copy.descriptionNow} mobileDescription={service && (totals ? copy.descriptionPhone : copy.descriptionNowPhone)(service.name)} className="mb-0 lg:mb-0 lg:[&_h1]:text-[28px] [&>p]:mt-1 lg:[&>p]:text-[15px]" />
        {options.length > 1 && <RateChips label={copy.pick} options={options} value={serviceId} format={(id) => services.get(id)?.name ?? ''} onChange={setPicked} />}
      </div>
      {state.status === 'failed' ? (
        <LoadFailed message={list.loadFailed} retryLabel={list.retry} onRetry={retry} />
      ) : state.status === 'loading' || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={3} withPill={false} />
      ) : service ? (
        <SkeletonReveal>
          <div className={cn('grid items-start gap-3 lg:gap-5', totals && 'xl:grid-cols-[minmax(0,1fr)_300px]')}>
            <Bars settings={state.data} service={service} />
            <p className="font-body text-[13px] leading-4 text-[#4c5b73] lg:hidden">{copy.notePhone}</p>
            {totals && <Totals service={service} />}
          </div>
        </SkeletonReveal>
      ) : (
        <p className="font-body text-[14px] text-[#4c5b73]">{copy.empty}</p>
      )}
    </div>
  );
}

function Bars({ settings, service }: { settings: CommissionSettings; service: CommissionService }) {
  const rows = settings.people
    .filter((person) => person.services.some((item) => item.id === service.id))
    .map((person) => ({
      id: person.memberId,
      label: person.role === 'owner' ? copy.noCommission(list.you(person.name)) : copy.person(person.name, formatRate(rateKind(person), serviceRate(person, service.id, settings.defaultPercent))),
      margin: marginFor(person, service, settings.defaultPercent),
    }))
    .sort((a, b) => b.margin - a.margin);
  const lowest = rows.length > 1 ? rows[rows.length - 1]!.margin : null;

  return (
    <section className="font-body flex flex-col gap-[22px] rounded-[16px] border border-[#dce2eb] bg-white p-4 lg:rounded-[20px] lg:p-7">
      <h2 className="text-[15px] font-semibold leading-[18px] text-[#070b19] max-lg:sr-only">{copy.heading(service.name)}</h2>
      <ul className="flex flex-col gap-3.5 lg:gap-[22px]">
        {rows.map((row) => (
          <li key={row.id}>
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-[13px] font-medium text-[#4c5b73] lg:text-[14px]">{row.label}</span>
              <span className={cn('text-[14px] font-semibold lg:text-[16px]', row.margin < 0 ? 'text-[#bf2626]' : 'text-[#070b19]')}>{formatMargin(row.margin)}</span>
            </p>
            {/* against the price, so a full bar would mean keeping all of it */}
            <div aria-hidden="true" className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#edf1f6] lg:mt-2 lg:h-3.5">
              <div
                className={cn('h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none', row.margin === lowest ? 'bg-[#eeff00]' : 'bg-[#070b19]')}
                style={{ width: `${Math.max(0, Math.min(100, (row.margin / Math.max(1, service.price)) * 100))}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
      <p className="hidden text-[13px] leading-4 text-[#4c5b73] lg:block">{copy.note(formatNaira(service.price), formatNaira(service.materials))}</p>
    </section>
  );
}

function Totals({ service }: { service: CommissionService }) {
  const [totals, setTotals] = useState<ServiceMargins | null>(null);

  // the bars work without them
  useEffect(() => {
    let cancelled = false;
    setTotals(null);
    commissionApi
      .getServiceMargins(service.id)
      .then((next) => !cancelled && setTotals(next))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [service.id]);

  if (!totals) return <div className="h-[90px]" />;
  return (
    <dl className="grid grid-cols-2 gap-2.5 lg:grid-cols-3 lg:gap-4 xl:grid-cols-1">
      <Total value={totals.margin} format={formatMargin} label={copy.yours} className="max-lg:border max-lg:border-[#dce2eb] max-lg:bg-white lg:bg-[#e0f7e5]" />
      <Total value={totals.commissionPaid} format={formatNaira} label={copy.paid} className="border border-[#dce2eb] bg-white" />
      <Total value={totals.visits} format={String} label={copy.visits(service.name, totals.visits)} className="hidden border lg:flex border-[#dce2eb] bg-white" />
    </dl>
  );
}

function Total({ value, format, label, className }: { value: number; format: (value: number) => string; label: string; className: string }) {
  return (
    <div className={cn('font-body flex flex-col-reverse justify-end rounded-[14px] p-3 lg:rounded-[18px] lg:p-5', className)}>
      <dt className="text-[12px] leading-4 text-[#4c5b73] lg:mt-1 lg:text-[13px]">{label}</dt>
      <dd className="text-[18px] font-semibold text-[#070b19] lg:text-[28px] lg:leading-[34px]">
        <CountUp value={value} format={format} duration={900} />
      </dd>
    </div>
  );
}
