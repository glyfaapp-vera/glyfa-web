import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { ActionRow } from '@/components/ui/ListRow';
import { costCopy } from '@/data/stockCopy';
import { TweenNumber } from '@/components/effects/TweenNumber';
import { Button } from '@/components/ui/Button';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { Pager } from '@/components/ui/Pager';
import { SearchField } from '@/components/ui/SearchField';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { lifecycleCopy } from '@/data/lifecycleCopy';
import { listCopy, searchCopy } from '@/data/listCopy';
import { serviceCopy } from '@/data/serviceCopy';
import { useClientList } from '@/hooks/usePagedList';
import { cn } from '@/lib/cn';
import { PAGE_SIZE } from '@/lib/paging';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { usePageTitle } from '@/pages/app/usePageTitle';
import { AuthApiError } from '@/services/authTypes';
import { mockServiceControls, serviceApi, type ListedService, type RetiredService, type ServiceEarnings, type ServicePause } from '@/services/serviceApi';
import { LoadFailed } from '../customers/LoadFailed';
import { CannotDeleteDialog, darkAction, DeleteDialog, PauseSheet, RetireDialog, ServiceMenu, type ServiceAction } from './LifecycleDialogs';
import { backDay, busiest, changePercent, everBooked, lastMonthName, retiredWhen, shortLength } from './lifecycleRules';
import { formatNaira } from './serviceRules';
import add from '@/assets/icons/solar-add-circle.svg';
import archiveMuted from '@/assets/icons/solar-archive-muted.svg';
import dots from '@/assets/icons/solar-menu-dots.svg';
import restart from '@/assets/icons/solar-restart.svg';

const list = serviceCopy.list;
const copy = lifecycleCopy.list;
const said = lifecycleCopy.toast;

type Tab = 'active' | 'retired';
const TABS: readonly Tab[] = ['active', 'retired'];
type Load = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; active: ListedService[]; retired: RetiredService[]; earnings: ServiceEarnings | null };
type Asking = { kind: 'pause' | 'retire' | 'blocked' | 'delete'; service: ListedService };

// X-06 (17 December redesign). owner only
export function ServicesPage() {
  const { business } = useAppData();
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  return <OwnerServicesPage />;
}

function OwnerServicesPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const desktop = useIsDesktop();
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('show') === 'retired' ? 'retired' : 'active';
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [asking, setAsking] = useState<Asking | null>(null);
  const [busy, setBusy] = useState(false);
  const { showSkeleton, showContent } = useSkeletonTiming(load.status === 'loading');
  usePageTitle(list.title);

  const fetchAll = useCallback(async () => {
    const [active, retired, earnings] = await Promise.all([serviceApi.listServices(), serviceApi.listRetired(), serviceApi.getEarnings().catch(() => null)]);
    setLoad({ status: 'ready', active, retired, earnings });
  }, []);

  const start = useCallback(() => {
    setLoad({ status: 'loading' });
    fetchAll().catch(() => setLoad({ status: 'failed' }));
  }, [fetchAll]);
  const undone = (useLocation().state as { undone?: number } | null)?.undone;
  useEffect(start, [start, undone]);

  /** does it, says so, and shows the list as it is now */
  async function run(name: string, change: () => Promise<void>, done: string, undo?: () => Promise<void>, undoneText = '') {
    setBusy(true);
    try {
      await change();
      setAsking(null);
      toast({ title: done, topic: `service-${name}`, ...(undo && { action: { label: said.undo, onClick: () => void run(name, undo, undoneText) } }) });
      // the change went through even if the list can't be read again
      await fetchAll().catch(() => setLoad({ status: 'failed' }));
    } catch (error) {
      toast({ tone: 'error', title: said.failed, description: requestErrorMessage(error) });
      // booked since the list was read
      if (error instanceof AuthApiError && error.code === 'conflict') {
        setAsking(null);
        await fetchAll().catch(() => undefined);
      }
    }
    setBusy(false);
  }

  function pick(action: ServiceAction, service: ListedService) {
    setMenuFor(null);
    if (action === 'edit') navigate(`/app/services/item/${service.id}`);
    else if (action === 'details') navigate(`/app/services/details/${service.id}`);
    else if (action === 'costs') navigate(`/app/services/item/${service.id}#costs`);
    else if (action === 'pause') setAsking({ kind: 'pause', service });
    else if (action === 'retire') setAsking({ kind: 'retire', service });
    else if (action === 'delete') setAsking({ kind: everBooked(service) ? 'blocked' : 'delete', service });
    else {
      const { pause } = service;
      void run(service.name, () => serviceApi.resumeService(service.id), said.resumed(service.name), pause ? () => serviceApi.pauseService(service.id, pause) : undefined, pause ? said.paused(backDay(pause.until)) : '');
    }
  }

  const pauseIt = ({ id, name }: ListedService, pause: ServicePause) => run(name, () => serviceApi.pauseService(id, pause), said.paused(backDay(pause.until)), () => serviceApi.resumeService(id), said.resumed(name));
  const retire = ({ id, name }: ListedService) => run(name, () => serviceApi.archiveService(id), said.retired(name), serviceApi.canRestore ? () => serviceApi.restoreService(id) : undefined, said.restored(name));
  const restore = ({ id, name }: RetiredService) => run(name, () => serviceApi.restoreService(id), said.restored(name), () => serviceApi.archiveService(id), said.retired(name));

  const counts = load.status === 'ready' ? { active: load.active.length, retired: load.retired.length } : null;
  const addButton = desktop ? (
    <Button variant="outline" className={cn(darkAction, 'h-[42px] rounded-[14px] px-[18px] text-[14px] lg:h-[42px] lg:rounded-[14px]')} onClick={() => navigate('/app/services/add')}>
      <img src={add} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
      {copy.add}
    </Button>
  ) : (
    <Button variant="outline" aria-label={copy.add} className={cn(darkAction, 'h-11 w-11 shrink-0 rounded-[14px] px-0')} onClick={() => navigate('/app/services/add')}>
      <img src={add} alt="" aria-hidden="true" className="h-5 w-5" />
    </Button>
  );
  const tabs = counts && <Tabs tab={tab} counts={counts} onPick={(next) => setParams(next === 'active' ? {} : { show: next }, { replace: true })} />;

  let body: ReactNode = null;
  if (load.status === 'failed') body = <LoadFailed message={list.loadFailed} retryLabel={list.retry} onRetry={start} />;
  else if (load.status === 'loading' || !showContent) body = showSkeleton ? <ListRowsSkeleton rows={4} withPill={false} /> : null;
  else if (tab === 'retired') body = <Retired services={load.retired} busy={busy} desktop={desktop} onRestore={(service) => void restore(service)} />;
  else {
    const rowProps = { menuFor, onMenu: (id: string | null) => setMenuFor(id), onPick: pick };
    body = (
      <>
        <Stats services={load.active} earnings={load.earnings} />
        <Active services={load.active} desktop={desktop} {...rowProps} />
        {/* M-12.3 has no drawn way in yet: a row under the list */}
        {load.active.length > 0 && <ActionRow title={costCopy.keep.link} description={costCopy.keep.linkLine} onClick={() => navigate('/app/services/keep')} className="mt-1" />}
        {mockServiceControls && counts!.active + counts!.retired === 0 && (
          <TextLink onClick={() => (mockServiceControls?.fillWithSamples(), start())}>{list.devFill}</TextLink>
        )}
      </>
    );
  }

  const service = asking?.service;
  const close = () => setAsking(null);
  return (
    <div className="animate-step flex flex-col gap-6 lg:pt-2">
      <div className="flex items-center justify-between gap-5">
        <div className="flex items-center gap-5">
          <h1 className="font-head text-[28px] font-semibold leading-[42px] text-[#070b19] lg:text-[32px] lg:leading-[48px]">{list.title}</h1>
          {desktop && tabs}
        </div>
        {addButton}
      </div>
      {!desktop && tabs}
      {load.status === 'ready' && showContent ? <SkeletonReveal className="flex flex-col gap-6">{body}</SkeletonReveal> : body}
      {service && asking.kind === 'pause' && <PauseSheet service={service} busy={busy} onPause={(pause) => void pauseIt(service, pause)} onClose={close} />}
      {service && asking.kind === 'retire' && <RetireDialog service={service} busy={busy} onConfirm={() => void retire(service)} onClose={close} />}
      {service && asking.kind === 'blocked' && <CannotDeleteDialog service={service} onRetire={() => setAsking({ kind: 'retire', service })} onClose={close} />}
      {service && asking.kind === 'delete' && <DeleteDialog service={service} busy={busy} onConfirm={() => void run(service.name, () => serviceApi.deleteService(service.id), said.deleted(service.name))} onClose={close} />}
    </div>
  );
}

function Tabs({ tab, counts, onPick }: { tab: Tab; counts: Record<Tab, number>; onPick: (tab: Tab) => void }) {
  return (
    <div role="group" aria-label={copy.filter} className="relative flex gap-2">
      <GooeyPill activeKey={tab} fill="bg-[#070b19]" />
      {TABS.map((option) => {
        const on = option === tab;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={on}
            data-goo-active={on}
            onClick={() => onPick(option)}
            className={cn('group h-9 rounded-full border px-4 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2', on ? 'border-transparent font-semibold text-white' : 'border-[#e2e4e9] bg-white font-medium text-[#666666] hover:border-[#070b19]')}
          >
            <span className={cn(gooeyLabel, 'gap-1.5')}>
              {copy.tabs[option]}
              <span className={cn('rounded-full px-1.5 py-px text-[11px] font-semibold leading-[13px] text-[#070b19]', on ? 'bg-[#eeff00]' : 'bg-white')}>{counts[option]}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

// the design's two cards: most booked, and what came in. left out when the backend can't say
function Stats({ services, earnings }: { services: ListedService[]; earnings: ServiceEarnings | null }) {
  const top = busiest(services).filter((service) => service.monthVisits !== null);
  const leader = top[0];
  if (!leader?.monthVisits || !earnings) return null;
  const most = leader.monthVisits;
  const change = changePercent(earnings.thisMonth, earnings.lastMonth);
  return (
    <div className="font-body grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-5">
      <section className="relative flex min-h-[152px] flex-col overflow-hidden rounded-[22px] bg-[#070b19] p-[18px] text-white lg:min-h-[141px] lg:flex-row lg:items-end lg:gap-6 lg:rounded-[24px] lg:p-6">
        <Rings className="-top-[170px] left-10 lg:-top-[150px] lg:-left-[60px]" />
        <div className="relative min-w-0 lg:self-center">
          <h2 className="text-[13px] font-medium leading-4 text-white/60">{copy.mostBooked}</h2>
          <p className="mt-2.5 truncate text-[16px] font-semibold leading-[19px] lg:mt-1.5 lg:font-head lg:text-[22px] lg:leading-[33px]">{leader.name}</p>
          <p className="mt-2.5 hidden text-[12px] italic leading-[15px] text-white/60 lg:mt-1.5 lg:block">{copy.monthVisits(most)}</p>
        </div>
        {/* tallest first, one bar per service */}
        <div aria-hidden="true" className="relative mt-2.5 flex h-9 items-end gap-[5px] lg:mt-0 lg:h-16 lg:w-[200px] lg:gap-2">
          {top.map((service, index) => (
            <span key={service.id} className={cn('flex-1 origin-bottom motion-safe:animate-[bar-rise_0.6s_ease-out_both]', index === 0 ? 'bg-[#eeff00]' : 'bg-white/[0.14]')} style={{ height: `${Math.max(12, ((service.monthVisits ?? 0) / most) * 100)}%`, animationDelay: `${index * 60}ms` }} />
          ))}
        </div>
        <p className="relative mt-auto pt-2.5 text-[12px] italic leading-[15px] text-white/60 lg:hidden">{copy.monthVisits(most)}</p>
      </section>
      <section className="relative flex min-h-[152px] flex-col overflow-hidden rounded-[22px] bg-[#f6ff99] p-[18px] lg:min-h-[141px] lg:rounded-[24px] lg:p-6">
        <Dots />
        <h2 className="relative text-[13px] font-medium leading-4 text-[#666666]">{copy.earned}</h2>
        <p className="relative mt-2.5 text-[22px] font-semibold leading-[27px] text-[#070b19] lg:text-[30px] lg:leading-9">
          <TweenNumber value={earnings.thisMonth} format={formatNaira} />
        </p>
        <span className={cn('relative mt-2.5 self-start rounded-full bg-white px-2 py-[3px] text-[12px] font-semibold leading-[15px]', change >= 0 ? 'text-[#147a3d]' : 'text-[#bf2626]')}>{copy.change(change, lastMonthName())}</span>
      </section>
    </div>
  );
}

const Rings = ({ className }: { className: string }) => (
  <svg aria-hidden="true" viewBox="0 0 260 260" className={cn('pointer-events-none absolute h-[260px] w-[260px] text-white/[0.06]', className)}>
    {[40, 70, 100, 128].map((r) => (
      <circle key={r} cx="130" cy="130" r={r} fill="none" stroke="currentColor" strokeWidth="1.5" />
    ))}
  </svg>
);

const Dots = () => (
  <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-[60%] bg-[radial-gradient(circle,rgba(7,11,25,0.12)_1.2px,transparent_1.6px)] bg-[length:12px_12px] [mask-image:linear-gradient(to_left,black,transparent)]" />
);

interface RowActions {
  menuFor: string | null;
  onMenu: (id: string | null) => void;
  onPick: (action: ServiceAction, service: ListedService) => void;
}

function Active({ services, desktop, ...actions }: { services: ListedService[]; desktop: boolean } & RowActions) {
  const rows = useClientList(services, (service) => [service.name]);
  const most = Math.max(1, ...services.map((service) => service.monthVisits ?? 0));
  const showMonth = services.some((service) => service.monthVisits !== null);
  const items = rows.page.items;
  return (
    <div className="flex flex-col gap-3.5">
      {/* not in the design: only once there's more than a page to look through */}
      {services.length > PAGE_SIZE && <SearchField value={rows.query} onChange={rows.setQuery} label={searchCopy.services} />}
      {rows.page.total === 0 ? (
        <p role="status" className="font-body text-[14px] text-[#666666]">
          {rows.query.trim() ? listCopy.noMatches(rows.query) : list.empty}
        </p>
      ) : desktop ? (
        <Table head={[copy.columns.service, copy.columns.length, copy.columns.price, ...(showMonth ? [copy.columns.month] : []), copy.columns.status, '']} month={showMonth}>
          {items.map((service) => (
            <div key={service.id} role="row" className={cn(ROW, showMonth ? COLS_MONTH : COLS, 'h-[77px]')}>
              <span role="cell" className={cn('flex min-w-0 items-center gap-3.5', service.pause && 'opacity-50')}>
                <Photo name={service.name} className="h-12 w-12 rounded-[14px]" />
                <span className="truncate text-[15px] font-semibold text-[#070b19]">{service.name}</span>
              </span>
              <span role="cell" className={cn('text-[14px] text-[#666666]', service.pause && 'opacity-50')}>{shortLength(service.minutes)}</span>
              <span role="cell" className={cn('text-[14px] font-semibold text-[#070b19]', service.pause && 'opacity-50')}>{formatNaira(service.price)}</span>
              {showMonth && (
                <span role="cell" className="flex items-center gap-3.5 text-[13px] font-medium text-[#666666]">
                  <span aria-hidden="true" className="h-2 w-[120px]">
                    <span className={cn('block h-full origin-left rounded-full motion-safe:animate-[bar-grow_0.6s_ease-out_both]', service.monthVisits === most ? 'bg-[#070b19]' : 'bg-[#eeff00]')} style={{ width: `${((service.monthVisits ?? 0) / most) * 100}%` }} />
                  </span>
                  {service.monthVisits}
                </span>
              )}
              <span role="cell">
                <Status service={service} />
              </span>
              <span role="cell" className="flex justify-end">
                <MenuButton service={service} {...actions} />
              </span>
            </div>
          ))}
        </Table>
      ) : (
        <ul className="font-body rounded-[24px] bg-white">
          {items.map((service) => (
            <li key={service.id} className="flex min-h-[85px] items-center gap-3.5 py-4 pr-2 pl-4">
              <Photo name={service.name} className={cn('h-[52px] w-[52px] rounded-[16px]', service.pause && 'opacity-50')} />
              <div className="min-w-0 flex-1">
                <p className={cn('truncate text-[15px] font-semibold leading-[18px] text-[#070b19]', service.pause && 'opacity-50')}>{service.name}</p>
                <p className={cn('mt-1 text-[13px] leading-4 text-[#666666]', service.pause && 'opacity-50')}>{[shortLength(service.minutes), service.upcoming ? copy.booked(service.upcoming) : null].filter(Boolean).join(' · ')}</p>
                {service.pause && <span className="mt-1.5 inline-block rounded-full bg-[#f6ff99] px-2 py-[3px] text-[11px] font-semibold leading-[13px] text-[#070b19]">{copy.back(backDay(service.pause.until))}</span>}
              </div>
              <span className={cn('shrink-0 text-[15px] font-semibold text-[#070b19]', service.pause && 'opacity-50')}>{formatNaira(service.price)}</span>
              <MenuButton service={service} {...actions} />
            </li>
          ))}
        </ul>
      )}
      <Pager page={rows.page.page} totalPages={rows.page.totalPages} onPage={rows.goToPage} />
    </div>
  );
}

const COLS = 'grid-cols-[minmax(0,374fr)_110px_120px_140px_40px]';
const COLS_MONTH = 'grid-cols-[minmax(0,374fr)_110px_120px_200px_140px_40px]';
const ROW = 'grid items-center gap-4 border-t border-[#e2e4e9] px-6';

function Table({ head, month, children }: { head: string[]; month: boolean; children: ReactNode }) {
  return (
    <div role="table" className="font-body rounded-[24px] bg-white">
      <div role="row" className={cn('grid h-[43px] items-center gap-4 px-6 text-[12px] font-medium text-[#666666]', month ? COLS_MONTH : COLS)}>
        {head.map((label, index) => (
          <span key={index} role="columnheader">
            {label}
          </span>
        ))}
      </div>
      {children}
    </div>
  );
}

function Status({ service }: { service: ListedService }) {
  return service.pause ? (
    <span className="rounded-full bg-[#f6ff99] px-2.5 py-1 text-[12px] font-semibold leading-[15px] text-[#070b19]">{copy.back(backDay(service.pause.until))}</span>
  ) : (
    <span className="rounded-full bg-[#e5f7eb] px-2.5 py-1 text-[12px] font-semibold leading-[15px] text-[#147a3d]">{copy.active}</span>
  );
}

function MenuButton({ service, menuFor, onMenu, onPick }: { service: ListedService } & RowActions) {
  const open = menuFor === service.id;
  return (
    <span className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={copy.options(service.name)}
        onClick={() => onMenu(open ? null : service.id)}
        className="flex h-8 w-8 items-center justify-center rounded-[10px] transition-colors hover:bg-[#f4f6fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]"
      >
        <img src={dots} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
      </button>
      {open && <ServiceMenu service={service} onPick={(action) => onPick(action, service)} onClose={() => onMenu(null)} />}
    </span>
  );
}

/** TODO(design): services have no photos yet, so the first letter stands in */
const Photo = ({ name, className }: { name: string; className: string }) => (
  <span aria-hidden="true" className={cn('font-head flex shrink-0 items-center justify-center bg-white text-[16px] font-semibold text-[#8a8f99] shadow-[0_0_0_1px_#eef0f3]', className)}>
    {name.trim().charAt(0).toUpperCase()}
  </span>
);

// X-06.7
function Retired({ services, busy, desktop, onRestore }: { services: RetiredService[]; busy: boolean; desktop: boolean; onRestore: (service: RetiredService) => void }) {
  const rows = useClientList(services, (service) => [service.name]);
  const restoreButton = (service: RetiredService) =>
    serviceApi.canRestore && (
      <Button variant="outline" disabled={busy} aria-label={copy.restoreLabel(service.name)} className="h-[34px] shrink-0 rounded-[12px] border border-[#e2e4e9] px-3 text-[13px] lg:h-[34px]" onClick={() => onRestore(service)}>
        <img src={restart} alt="" aria-hidden="true" className="h-[15px] w-[15px]" />
        {copy.restore}
      </Button>
    );
  const note = (
    <p className="font-body flex gap-2.5 text-[13px] italic leading-4 text-[#666666]">
      <img src={archiveMuted} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
      {copy.retiredNote}
    </p>
  );
  if (services.length === 0) return <p className="font-body text-[14px] text-[#666666]">{copy.noRetired}</p>;
  return (
    <div className="flex flex-col gap-6">
      {desktop ? (
        <Table head={[copy.columns.service, copy.columns.length, copy.columns.price, copy.columns.month, copy.columns.status, '']} month>
          {rows.page.items.map((service) => (
            <div key={service.id} role="row" className={cn(ROW, COLS_MONTH, 'h-[77px] grid-cols-[minmax(0,374fr)_110px_120px_200px_140px_96px]')}>
              <span role="cell" className="flex min-w-0 items-center gap-3.5">
                <Photo name={service.name} className="h-12 w-12 rounded-[14px] opacity-50" />
                <span className="truncate text-[15px] font-semibold text-[#8a8f99]">{service.name}</span>
              </span>
              <span role="cell" className="text-[14px] text-[#8a8f99]">{shortLength(service.minutes)}</span>
              <span role="cell" className="text-[14px] font-semibold text-[#8a8f99]">{formatNaira(service.price)}</span>
              <span role="cell" className="text-[14px] text-[#8a8f99]">—</span>
              <span role="cell">
                <span className="rounded-full bg-white px-2.5 py-1 text-[12px] font-semibold text-[#666666] shadow-[0_0_0_1px_#e2e4e9]">{copy.retiredOn(retiredWhen(service.retiredAt))}</span>
              </span>
              <span role="cell" className="flex justify-end">{restoreButton(service)}</span>
            </div>
          ))}
        </Table>
      ) : (
        <ul className="font-body rounded-[24px] bg-white">
          {rows.page.items.map((service) => (
            <li key={service.id} className="flex min-h-[86px] items-center gap-3.5 px-4 py-4">
              <Photo name={service.name} className="h-[52px] w-[52px] rounded-[16px] opacity-50" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold leading-[18px] text-[#8a8f99]">{service.name}</p>
                <p className="mt-1 text-[13px] leading-4 text-[#666666]">{[copy.retiredOn(retiredWhen(service.retiredAt)), service.past === null ? null : copy.past(service.past)].filter(Boolean).join(' · ')}</p>
              </div>
              {restoreButton(service)}
            </li>
          ))}
        </ul>
      )}
      <Pager page={rows.page.page} totalPages={rows.page.totalPages} onPage={rows.goToPage} />
      {note}
    </div>
  );
}
