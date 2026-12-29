import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { costCopy as copy, shareText, stockCopy } from '@/data/stockCopy';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { usePageTitle } from '@/pages/app/usePageTitle';
import { commissionApi } from '@/services/commissionApi';
import type { CommissionSettings } from '@/services/commissionTypes';
import { serviceApi } from '@/services/serviceApi';
import { costTotal, stockApi } from '@/services/stockApi';
import { Icon, InfoNote } from '../customerBooking/BookingParts';
import { LoadFailed } from '../customers/LoadFailed';
import { formatNaira } from '../services/serviceRules';
import { ServiceCosts } from './ServiceCosts';
import { keepFor, LOW_KEEP_PERCENT, type Keep } from './stockRules';
import chevronRight from '@/assets/icons/solar-chevron-right.svg';

interface Row {
  id: string;
  name: string;
  price: number;
  minutes: number;
  /** what the backend has as its materials */
  materials: number;
  hasCosts: boolean;
  keep: Keep;
}

type Sort = 'highest' | 'lowest';

// /app/services/keep/:serviceId? — M-12.3, with the picked service's costs (M-12.1) beside it on desktop
export function KeepPage() {
  usePageTitle(copy.keep.title);
  const { business } = useAppData();
  const { serviceId } = useParams();
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [commission, setCommission] = useState<CommissionSettings | null>(null);
  const [failed, setFailed] = useState(false);
  const [sort, setSort] = useState<Sort>('highest');
  const timing = useSkeletonTiming(!rows && !failed);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [services, rates] = await Promise.all([serviceApi.listServices(), commissionApi.getCommission().catch(() => null)]);
      const costs = await Promise.all(services.map((service) => stockApi.listCosts(service.id).catch(() => [])));
      setCommission(rates);
      setRows(
        services.map((service, index) => {
          const lines = costs[index]!;
          const materials = lines.length ? costTotal(lines) : service.materials;
          return { id: service.id, name: service.name, price: service.price, minutes: service.minutes, materials: service.materials, hasCosts: materials > 0, keep: keepFor(service, materials, rates) };
        }),
      );
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;

  const back = <BackLink label={copy.back} onClick={() => navigate('/app/services')} />;
  const heading = (
    <div>
      <h1 tabIndex={-1} className="font-head text-[28px] leading-[42px] font-semibold text-[#070b19] outline-none">
        {copy.keep.title}
      </h1>
      <p className="mt-0.5 text-[13px] text-[#666666]">{copy.keep.line}</p>
    </div>
  );
  if (failed || !rows) {
    return (
      <div className="font-body flex flex-col gap-[18px]">
        {back}
        {heading}
        {failed ? <LoadFailed message={copy.keep.loadFailed} retryLabel={stockCopy.retry} onRetry={() => void load()} /> : timing.showSkeleton && <ListRowsSkeleton rows={4} withPill={false} />}
      </div>
    );
  }

  // services with costs by what's left; the ones without go last, as there's nothing to rank them on
  const sorted = [...rows].sort((a, b) => (a.hasCosts !== b.hasCosts ? (a.hasCosts ? -1 : 1) : sort === 'highest' ? b.keep.keep - a.keep.keep : a.keep.keep - b.keep.keep));
  const weakest = rows.filter((row) => row.hasCosts).sort((a, b) => a.keep.percent - b.keep.percent)[0];
  const selected = desktop ? (rows.find((row) => row.id === serviceId) ?? sorted[0]) : undefined;
  const open = (row: Row) => (desktop ? navigate(`/app/services/keep/${row.id}`, { replace: true }) : navigate(`/app/services/item/${row.id}`));

  return (
    <div className="animate-step font-body flex flex-col gap-[18px] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-7">
      <div className="flex min-w-0 flex-col gap-[18px]">
        <div className="lg:hidden">{back}</div>
        {heading}
        <div role="radiogroup" aria-label={copy.keep.sort} className="relative flex gap-2">
          <GooeyPill activeKey={sort} fill="bg-[#070b19]" />
          {(['highest', 'lowest'] as const).map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={option === sort}
              data-goo-active={option === sort}
              onClick={() => setSort(option)}
              className={cn('group h-9 rounded-full border px-3.5 text-[13px] transition-colors focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none', option === sort ? 'border-transparent font-semibold text-white' : 'border-[#e2e4e9] bg-white font-medium text-[#666666] hover:border-[#070b19]')}
            >
              <span className={gooeyLabel}>{option === 'highest' ? copy.keep.highest : copy.keep.lowest}</span>
            </button>
          ))}
        </div>
        {rows.length === 0 ? (
          <p className="text-[14px] text-[#666666]">{copy.keep.empty}</p>
        ) : (
          <ul className="overflow-hidden rounded-[24px] bg-white shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
            {sorted.map((row, index) => {
              const low = row.keep.percent < LOW_KEEP_PERCENT;
              return (
                <li key={row.id} className={cn(index > 0 && 'border-t border-[#e2e4e9]')}>
                  <button
                    type="button"
                    aria-label={copy.keep.open(row.name)}
                    aria-current={selected?.id === row.id ? 'true' : undefined}
                    onClick={() => open(row)}
                    className={cn('flex w-full items-center gap-3 px-4 py-[13px] text-left transition-colors focus-visible:bg-[#f9fafb] focus-visible:outline-none', selected?.id === row.id ? 'bg-[#faffcc]' : 'hover:bg-[#f9fafb]')}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-[15px] font-semibold text-[#070b19]">{row.name}</span>
                        <span className="shrink-0 text-[14px] font-semibold text-[#070b19] tabular-nums">{row.hasCosts ? formatNaira(row.keep.keep) : '—'}</span>
                      </span>
                      <span className="mt-1.5 flex items-center gap-2">
                        <span className="text-[13px] text-[#666666]">{formatNaira(row.price)}</span>
                        {row.hasCosts ? (
                          <>
                            <span className="relative h-1.5 w-[90px] overflow-hidden rounded-[3px] bg-[#f4f5f7]">
                              <span className={cn('absolute inset-y-0 left-0 rounded-[3px] transition-[width] duration-700 ease-out motion-reduce:transition-none', low ? 'bg-[#d63030]' : 'bg-[#070b19]')} style={{ width: `${Math.max(0, Math.min(100, row.keep.percent))}%` }} />
                            </span>
                            <span className={cn('rounded-full px-2.5 py-1 text-[12px] leading-[15px] font-semibold', low ? 'bg-[#fceded] text-[#070b19]' : 'bg-[#eeff00] text-[#070b19]')}>{row.keep.percent}%</span>
                          </>
                        ) : (
                          <span className="rounded-full bg-[#f4f5f7] px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#070b19]">{copy.keep.addCosts}</span>
                        )}
                      </span>
                    </span>
                    <Icon src={chevronRight} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {weakest && weakest.keep.percent < LOW_KEEP_PERCENT && <InfoNote>{copy.keep.lowNote(weakest.name, shareText(weakest.keep.percent))}</InfoNote>}
      </div>

      {desktop && selected && (
        <div key={selected.id} className="flex min-w-0 flex-col gap-[18px] motion-safe:animate-step">
          <div>
            <h2 className="font-head text-[24px] leading-[36px] font-semibold text-[#070b19]">{selected.name}</h2>
            <p className="mt-1 text-[14px] text-[#666666]">{copy.summary(formatNaira(selected.price), selected.minutes)}</p>
          </div>
          <ServiceCosts
            service={selected}
            commission={commission}
            onMaterials={async (materials) => {
              await serviceApi.updateService(selected.id, { materials });
              void load();
            }}
          />
        </div>
      )}
    </div>
  );
}
