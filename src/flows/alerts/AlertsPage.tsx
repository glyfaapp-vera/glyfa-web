import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { Button } from '@/components/ui/Button';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { alertsCopy } from '@/data/alertsCopy';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { usePageTitle } from '@/pages/app/usePageTitle';
import type { Alert, AlertFilter } from '@/services/alertsApi';
import { LoadFailed } from '../customers/LoadFailed';
import { darkAction, lightAction } from '../services/LifecycleDialogs';
import { formatNaira } from '../services/serviceRules';
import { useAlertActions, visitRange } from './AlertActions';
import { AlertMenu, AlertRow, AlertTabs, AlertTile, CaughtUp, IconButton, shownFor, useAlerts, type AlertAction } from './AlertParts';
import { clock, daysBefore, firstNameOf, grouped, longWhen, titleOf } from './alertRules';
import arrow from '@/assets/icons/solar-arrow-right.svg';
import checkRead from '@/assets/icons/solar-check-read.svg';
import dots from '@/assets/icons/solar-menu-dots.svg';
import info from '@/assets/icons/solar-info-muted.svg';
import settingsIcon from '@/assets/icons/solar-settings.svg';
import users from '@/assets/icons/solar-users.svg';

const copy = alertsCopy;

// M-41.2 to 41.7: every alert. owners see the business, staff their own bookings
export function AlertsPage() {
  const { business } = useAppData();
  const navigate = useNavigate();
  const toast = useToast();
  const desktop = useIsDesktop();
  const staff = business.viewer.role === 'staff';
  const picked = (useLocation().state as { alertId?: string } | null)?.alertId ?? null;
  const { alerts, failed, retry, setRead, showSkeleton, showContent } = useAlerts();
  const { run, sheet } = useAlertActions({ staff, bookingUrl: business.bookingPageUrl, setRead });
  const [filter, setFilter] = useState<AlertFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(picked);
  usePageTitle(staff ? copy.mine : copy.title);

  const shown = alerts ? shownFor(alerts, filter) : [];
  const unread = alerts?.filter((alert) => !alert.read) ?? [];
  const empty = alerts !== null && shown.length === 0;
  const selected = desktop && !empty ? (shown.find((alert) => alert.id === selectedId) ?? grouped(shown)[0]?.items[0] ?? null) : null;

  function open(alert: Alert) {
    if (desktop) setSelectedId(alert.id);
    if (!alert.read) void setRead([alert.id], true);
  }

  async function markAll() {
    const ids = unread.map((alert) => alert.id);
    await setRead(ids, true);
    toast({ title: copy.markedAll, topic: 'alerts-read', action: { label: copy.undo, onClick: () => void setRead(ids, false) } });
  }

  // staff only read theirs: no tools in their design
  const tools = !staff && alerts !== null && !empty && (
    <div className="flex shrink-0 gap-2.5">
      <IconButton icon={checkRead} label={copy.markAll} onClick={() => void markAll()} disabled={unread.length === 0} />
      <IconButton icon={settingsIcon} label={copy.settings} onClick={() => navigate('/app/alerts/settings')} />
    </div>
  );

  return (
    <div className="font-body flex flex-col gap-5 lg:gap-6 lg:pt-2">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-head text-[32px] font-semibold leading-[44px] text-[#070b19] lg:leading-[48px]">{staff ? copy.mine : copy.title}</h1>
        {desktop && empty ? !staff && alerts && <AlertTabs value={filter} onChange={setFilter} alerts={alerts} counted={false} /> : tools}
      </div>
      {staff && (
        <p className="-mt-1 flex gap-2 text-[13px] leading-4 text-[#666666]">
          <img src={users} alt="" aria-hidden="true" className="h-4 w-4 shrink-0 opacity-60" />
          {copy.mineNote(business.ownerName)}
        </p>
      )}

      {failed ? (
        <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={retry} />
      ) : !alerts || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={5} withIcon withPill={false} />
      ) : (
        <SkeletonReveal>
          {!(desktop && empty) && !staff && <AlertTabs value={filter} onChange={setFilter} alerts={alerts} counted={unread.length > 0 || filter !== 'all'} className="mb-5 lg:mb-6" />}
          {empty ? (
            <CaughtUp />
          ) : (
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
              <AlertList alerts={shown} staff={staff} selectedId={selected?.id ?? null} onOpen={open} onAction={(alert, action) => void run(alert, action)} />
              {selected && <AlertDetail key={selected.id} alert={selected} staff={staff} onAction={(action) => void run(selected, action)} />}
            </div>
          )}
        </SkeletonReveal>
      )}
      {sheet}
    </div>
  );
}

/** Needs you, Today and Earlier, each on its own card */
export function AlertList({ alerts, staff, selectedId = null, compact = false, onOpen, onAction }: { alerts: readonly Alert[]; staff: boolean; selectedId?: string | null; compact?: boolean; onOpen: (alert: Alert) => void; onAction: (alert: Alert, action: AlertAction) => void }) {
  return (
    <div className="flex flex-col gap-5">
      {grouped(alerts).map((group) => (
        <section key={group.key} aria-label={copy.groups[group.key]}>
          {!compact && <h2 className="mb-2.5 text-[13px] font-medium text-[#666666]">{copy.groups[group.key]}</h2>}
          <ul className={cn('flex flex-col gap-1', !compact && 'rounded-[24px] bg-white p-1.5')}>
            {group.items.map((alert) => (
              <AlertRow key={alert.id} alert={alert} staff={staff} compact={compact} selected={alert.id === selectedId} onOpen={onOpen} onAction={onAction} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

// M-41.2 desktop: the picked alert in full
function AlertDetail({ alert, staff, onAction }: { alert: Alert; staff: boolean; onAction: (action: AlertAction) => void }) {
  const detail = copy.detail;
  const [menu, setMenu] = useState(false);
  const title = titleOf(alert, staff);
  const days = daysBefore(alert);
  const name = firstNameOf(alert.customer.name);
  const rows: [string, string][] = [
    [detail.customer, alert.customer.name],
    ...(alert.wasStartsAt ? ([[detail.was, longWhen(alert.wasStartsAt)], [detail.now, longWhen(alert.startsAt)]] as [string, string][]) : []),
    [detail.visit, `${visitRange(alert)} · ${alert.staffName}`],
    ...(alert.amount ? ([[detail.deposit, alert.depositKept ? detail.kept(formatNaira(alert.amount)) : detail.paid(formatNaira(alert.amount))]] as [string, string][]) : []),
    ...(alert.kind === 'cancelled' ? ([[detail.slot, detail.free]] as [string, string][]) : []),
  ];
  const fill = !staff && alert.kind === 'cancelled' && alert.needsYou;

  return (
    <section aria-label={title} className="sticky top-24 flex flex-col gap-5 rounded-[28px] bg-white p-6">
      <div className="flex items-start gap-4">
        <AlertTile kind={alert.kind} className="h-12 w-12" />
        <div className="min-w-0 flex-1">
          <h2 className="font-head text-[22px] font-semibold leading-8 text-[#070b19]">{title}</h2>
          <p className="text-[13px] text-[#666666]">{detail.when(`${isTodayLabel(alert.at)}, ${clock(alert.at)}`, alert.kind === 'cancelled' && days > 0 ? detail.daysBefore(days) : null)}</p>
        </div>
        <div className="relative shrink-0">
          <button type="button" aria-label={copy.options(title)} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((open) => !open)} className="flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-[#eef0f3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
            <img src={dots} alt="" aria-hidden="true" className="h-5 w-5" />
          </button>
          {menu && (
            <AlertMenu
              alert={alert}
              staff={staff}
              onClose={() => setMenu(false)}
              onPick={(action) => {
                setMenu(false);
                onAction(action);
              }}
            />
          )}
        </div>
      </div>

      <dl className="rounded-[20px] border-[1.5px] border-[#e2e4e9] px-4">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-4 border-b border-[#eef0f3] py-3.5 text-[13px] last:border-b-0">
            <dt className="text-[#666666]">{label}</dt>
            <dd className="text-right font-semibold text-[#070b19]">{value}</dd>
          </div>
        ))}
      </dl>

      {alert.depositKept && (
        <p className="flex gap-2 text-[12px] leading-4 text-[#666666]">
          <img src={info} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
          {detail.keptNote}
        </p>
      )}

      <div className="flex gap-3">
        {fill && (
          <Button variant="outline" className={cn(darkAction, 'flex-1 gap-2.5')} onClick={() => onAction('fill')}>
            {copy.menu.fill}
            <img src={arrow} alt="" aria-hidden="true" className="h-5 w-5 invert" />
          </Button>
        )}
        {alert.customer.phone && (
          <Button variant="outline" className={cn(lightAction, 'flex-1')} onClick={() => onAction('message')}>
            {copy.menu.message(name)}
          </Button>
        )}
        {alert.kind !== 'cancelled' && (
          <Button variant="outline" className={cn(lightAction, 'flex-1')} onClick={() => onAction('open')}>
            {copy.menu.open}
          </Button>
        )}
      </div>
    </section>
  );
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
function isTodayLabel(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, now)) return copy.detail.today;
  if (sameDay(date, yesterday)) return copy.detail.yesterday;
  return longWhen(iso).split(',')[0] ?? '';
}
