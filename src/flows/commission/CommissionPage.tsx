import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { CountUp } from '@/components/effects/CountUp';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { commissionCopy } from '@/data/commissionCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { commissionApi, type CommissionPerson, type CommissionService, type CommissionSettings, type ServiceMargins } from '@/services/commissionApi';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { formatNaira } from '../services/serviceRules';
import { DarkStepper, DefaultCard, Initial, RatePill } from './CommissionParts';
import { formatMargin, formatRate, hasRate, marginFor, rateKind, rateValue } from './commissionRules';
import { BackButton, PersonEditor } from './PersonRatePage';
import chevronRight from '@/assets/icons/solar-chevron-right.svg';
import lockMuted from '@/assets/icons/solar-lock-muted.svg';

const copy = commissionCopy.list;
const SAVE_PAUSE_MS = 600;

/** the service most of the staff do, for the "your margin on" column */
export function exampleService(people: readonly CommissionPerson[]): CommissionService | undefined {
  const counts = new Map<string, { service: CommissionService; count: number }>();
  for (const person of people) {
    if (person.role !== 'staff') continue;
    for (const service of person.services) counts.set(service.id, { service, count: (counts.get(service.id)?.count ?? 0) + 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count)[0]?.service ?? people.find((person) => person.role === 'owner')?.services[0];
}

// M-36.1, and 36.4 once a rate was saved. on desktop a person's editor opens beside the list. owner only
export function CommissionPage({ selectedId }: { selectedId?: string }) {
  const { business } = useAppData();
  const { key } = useLocation();
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  // Undo comes back here while the page is open, and has to load again
  return <OwnerCommissionPage key={selectedId ? undefined : key} selectedId={selectedId} />;
}

function OwnerCommissionPage({ selectedId }: { selectedId?: string }) {
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const { state, retry, showSkeleton, showContent } = useLoad<CommissionSettings>(() => commissionApi.getCommission());
  const selected = state.status === 'ready' && selectedId ? state.data.people.find((person) => person.memberId === selectedId && person.role === 'staff') : undefined;
  if (state.status === 'ready' && selectedId && !selected) return <Navigate to="/app/commission" replace />;

  return (
    <div className="animate-step flex flex-col gap-[22px] lg:pt-2">
      {!desktop && <BackButton label={copy.back} onClick={() => navigate('/app/team')} />}
      <div>
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-head text-[28px] font-semibold leading-[42px] text-[#070b19] lg:text-[32px] lg:leading-[48px]">{copy.title}</h1>
          {state.status === 'ready' && state.data.planName && <span className="font-body rounded-full bg-[#f6ff99] px-2.5 py-1 text-[12px] font-semibold leading-[15px] text-[#070b19]">{copy.plan(state.data.planName)}</span>}
        </div>
        {desktop && <p className="font-body mt-1 text-[15px] leading-[18px] text-[#666666]">{copy.description}</p>}
      </div>
      {state.status === 'failed' ? (
        <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={retry} />
      ) : state.status === 'loading' || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={4} />
      ) : (
        <SkeletonReveal>
          <Content initial={state.data} selected={selected} desktop={desktop} />
        </SkeletonReveal>
      )}
    </div>
  );
}

function Content({ initial, selected, desktop }: { initial: CommissionSettings; selected?: CommissionPerson; desktop: boolean }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [defaultPercent, setDefaultPercent] = useState(initial.defaultPercent);
  const savedDefault = useRef(initial.defaultPercent);
  const unsaved = useRef<number | null>(null);

  const saveDefault = useCallback(() => {
    const percent = unsaved.current;
    if (percent === null) return;
    unsaved.current = null;
    commissionApi
      .setDefaultPercent(percent)
      .then(() => {
        savedDefault.current = percent;
      })
      .catch((error) => {
        toast({ tone: 'error', title: copy.saveFailed, description: requestErrorMessage(error) });
        setDefaultPercent(savedDefault.current);
      });
  }, [toast]);

  // saves once the owner stops pressing, or right away when they leave before that
  useEffect(() => {
    if (unsaved.current === null) return;
    const timer = window.setTimeout(saveDefault, SAVE_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [defaultPercent, saveDefault]);
  useEffect(() => saveDefault, [saveDefault]);

  const people = initial.people.filter((person) => desktop || person.role === 'staff');
  const example = exampleService(initial.people);
  const defaultCard = defaultPercent !== null && (
    <DefaultCard
      title={copy.defaultTitle}
      note={copy.defaultBodyPhone}
      percent={defaultPercent}
      stepper={
        <DarkStepper label={copy.defaultTitle} value={defaultPercent} step={5} max={100} onChange={(percent) => ((unsaved.current = percent), setDefaultPercent(percent))} />
      }
    />
  );
  const note = (
    <p className="font-body flex gap-2.5 text-[13px] italic leading-4 text-[#666666]">
      <img src={lockMuted} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
      {copy.onlyYou}
    </p>
  );
  const open = (person: CommissionPerson) => navigate(`/app/commission/person/${person.memberId}`, { replace: desktop && Boolean(selected) });

  if (!desktop) {
    return (
      <div className="flex flex-col gap-[22px]">
        {defaultCard}
        <div className="flex flex-col gap-3">
          <div className="font-body flex items-center justify-between">
            <h2 className="text-[13px] font-medium text-[#666666]">{copy.eachPerson}</h2>
            <Link to="/app/commission/margins" className="rounded text-[13px] font-semibold text-[#007782] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
              {copy.marginsLink} →
            </Link>
          </div>
          <ul className="font-body overflow-hidden rounded-[24px] bg-white">
            {people.map((person) => (
              <li key={person.memberId}>
                <button type="button" onClick={() => open(person)} className="flex min-h-[75px] w-full items-center gap-3.5 px-[18px] py-4 text-left transition-colors hover:bg-[#fdffe3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#070b19]">
                  <Initial name={person.name} className="h-[42px] w-[42px] text-[16px]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold leading-[18px] text-[#070b19]">{person.name}</span>
                    <span className="mt-0.5 block text-[13px] leading-4 text-[#666666]">{lineOf(person, defaultPercent)}</span>
                  </span>
                  <RatePill text={rateText(person, defaultPercent)} own={person.value !== null || defaultPercent === null} />
                  <img src={chevronRight} alt="" aria-hidden="true" className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
        {note}
      </div>
    );
  }

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px] 2xl:grid-cols-[minmax(0,1fr)_440px]">
      <div className="flex min-w-0 flex-col gap-3">
        {defaultCard}
        <div role="table" className="font-body overflow-hidden rounded-[24px] bg-white">
          <div role="row" className={cn(COLS, 'h-[41px] text-[12px] font-medium text-[#666666]')}>
            <span role="columnheader">{copy.columns.person}</span>
            <span role="columnheader">{copy.columns.rate}</span>
            <span role="columnheader">{example ? copy.marginOn(example.name) : ''}</span>
            <span role="columnheader" />
          </div>
          {people.map((person) => {
            const on = person.memberId === selected?.memberId;
            const margin = example ? marginFor(person, example, defaultPercent) : null;
            const doesIt = example && (person.role === 'owner' || person.services.some((service) => service.id === example.id));
            const owner = person.role === 'owner';
            const cells: ReactNode = (
              <>
                <span role="cell" className="flex min-w-0 items-center gap-3">
                  <Initial name={person.name} yellow={owner} className="h-9 w-9 text-[14px]" />
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-semibold text-[#070b19]">{owner ? copy.you(person.name) : person.name}</span>
                    <span className="block text-[12px] text-[#666666]">{lineOf(person, defaultPercent)}</span>
                  </span>
                </span>
                <span role="cell">
                  <RatePill text={owner ? null : rateText(person, defaultPercent)} own={person.value !== null || defaultPercent === null} />
                </span>
                <span role="cell" className="flex items-center gap-3 text-[13px] font-semibold text-[#070b19]">
                  {doesIt && margin !== null && example ? (
                    <>
                      <span aria-hidden="true" className="h-2 w-full max-w-[120px] overflow-hidden rounded-full bg-[#f1f2f5]">
                        <span className={cn('block h-full rounded-full transition-[width] duration-500', on ? 'bg-[#eeff00]' : 'bg-[#070b19]')} style={{ width: `${Math.max(0, Math.min(100, (margin / Math.max(1, example.price)) * 100))}%` }} />
                      </span>
                      {formatMargin(margin)}
                    </>
                  ) : (
                    <span className="font-normal text-[#8a8f99]">—</span>
                  )}
                </span>
                <span role="cell" className="flex justify-end">
                  {!owner && <img src={chevronRight} alt="" aria-hidden="true" className="h-4 w-4" />}
                </span>
              </>
            );
            return owner ? (
              <div key={person.memberId} role="row" className={cn(COLS, 'h-[67px] border-t border-[#e2e4e9]')}>
                {cells}
              </div>
            ) : (
              <Link key={person.memberId} role="row" to={`/app/commission/person/${person.memberId}`} replace={Boolean(selected)} aria-current={on ? 'true' : undefined} className={cn(COLS, 'h-[67px] border-t border-[#e2e4e9] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#070b19]', on ? 'bg-[#f6ff99]' : 'hover:bg-[#fdffe3]')}>
                {cells}
              </Link>
            );
          })}
        </div>
        {note}
      </div>
      {selected ? <PersonEditor key={selected.memberId} person={selected} defaultPercent={defaultPercent} inline onClose={() => navigate('/app/commission', { replace: true })} /> : <Totals people={initial.people} />}
    </div>
  );
}

const COLS = 'grid grid-cols-[minmax(0,1.6fr)_80px_minmax(0,1.4fr)_24px] items-center gap-4 px-[22px]';

function rateText(person: CommissionPerson, defaultPercent: number | null): string {
  return hasRate(person, defaultPercent) ? formatRate(rateKind(person), rateValue(person, defaultPercent)) : copy.none;
}

/** "Stylist · own rate", "Owner · no commission" */
function lineOf(person: CommissionPerson, defaultPercent: number | null): string {
  if (person.role === 'owner') return copy.line(copy.owner, copy.noCommission);
  const own = Object.keys(person.serviceRates).length;
  const what = own > 0 ? copy.differ(own).replace(/^./, (c) => c.toLowerCase()) : person.value === null && defaultPercent !== null ? copy.isDefaultLower : person.value === null ? copy.services(person.services.length).toLowerCase() : copy.ownLower;
  return copy.line(person.title ?? copy.staff, what);
}

// M-36.4 desktop: the month at a glance beside the list
function Totals({ people }: { people: CommissionPerson[] }) {
  const [totals, setTotals] = useState<ServiceMargins | null>(null);
  useEffect(() => {
    if (!commissionApi.hasTotals) return;
    let cancelled = false;
    const ids = [...new Set(people.flatMap((person) => person.services.map((service) => service.id)))];
    Promise.all(ids.map((id) => commissionApi.getServiceMargins(id))).then(
      (all) => !cancelled && setTotals(all.reduce((sum, item) => ({ margin: sum.margin + item.margin, commissionPaid: sum.commissionPaid + item.commissionPaid, visits: sum.visits + item.visits }), { margin: 0, commissionPaid: 0, visits: 0 })),
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [people]);

  return (
    <section className="font-body flex flex-col gap-3.5 rounded-[24px] bg-white p-6">
      {totals && (
        <>
          <h2 className="text-[13px] font-medium text-[#666666]">{copy.last30}</h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[18px] bg-[#070b19] p-4">
              <p className="text-[12px] font-medium text-white/60">{copy.yourMargin}</p>
              <p className="mt-1 text-[20px] font-semibold text-white">
                <CountUp value={totals.margin} format={formatMargin} duration={900} />
              </p>
            </div>
            <div className="rounded-[18px] bg-[#f6ff99] p-4">
              <p className="text-[12px] font-medium text-[#666666]">{copy.commissionPaid}</p>
              <p className="mt-1 text-[20px] font-semibold text-[#070b19]">
                <CountUp value={totals.commissionPaid} format={formatNaira} duration={900} />
              </p>
            </div>
          </div>
        </>
      )}
      <Link to="/app/commission/margins" className="flex items-center gap-1.5 self-start rounded text-[14px] font-semibold text-[#007782] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
        {copy.seeMargins}
        <img src={chevronRight} alt="" aria-hidden="true" className="h-4 w-4 [filter:invert(29%)_sepia(80%)_saturate(1200%)_hue-rotate(155deg)]" />
      </Link>
    </section>
  );
}
