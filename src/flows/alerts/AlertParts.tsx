import { useCallback, useEffect, useRef, useState } from 'react';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { useSkeletonTiming } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { alertsCopy } from '@/data/alertsCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { alertsApi, announceAlertsChanged, onAlertsChanged, type Alert, type AlertFilter, type AlertKind } from '@/services/alertsApi';
import { matches, stamp, titleOf, lineOf } from './alertRules';
import caughtUpArt from '@/assets/illustrations/caught-up.svg';
import addCircle from '@/assets/icons/solar-add-circle.svg';
import bellDanger from '@/assets/icons/solar-bell-danger.svg';
import calendarAdd from '@/assets/icons/solar-calendar-add.svg';
import chat from '@/assets/icons/solar-chat-round-dots.svg';
import checkRead from '@/assets/icons/solar-check-read.svg';
import clock from '@/assets/icons/solar-clock-circle.svg';
import close from '@/assets/icons/solar-close-circle.svg';
import dots from '@/assets/icons/solar-menu-dots.svg';
import eye from '@/assets/icons/solar-eye.svg';
import restart from '@/assets/icons/solar-restart.svg';
import wallet from '@/assets/icons/solar-wallet-success.svg';

const copy = alertsCopy;

const TILES: Record<AlertKind, { icon: string; bg: string }> = {
  cancelled: { icon: close, bg: 'bg-[#fff0f0]' },
  'move-request': { icon: restart, bg: 'bg-[#edf1f6]' },
  booked: { icon: calendarAdd, bg: 'bg-[#f6ff99]' },
  paid: { icon: wallet, bg: 'bg-[#e5f7eb]' },
  moved: { icon: clock, bg: 'bg-[#edf1f6]' },
};

export function AlertTile({ kind, className }: { kind: AlertKind; className?: string }) {
  const tile = TILES[kind];
  return (
    <span aria-hidden="true" className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px]', tile.bg, className)}>
      <img src={tile.icon} alt="" className="h-5 w-5" />
    </span>
  );
}

/** the list, kept fresh when anything marks alerts read */
export function useAlerts() {
  const toast = useToast();
  const [alerts, setAlerts] = useState<Alert[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await alertsApi.list();
      setAlerts(next);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
    return onAlertsChanged(() => void load());
  }, [load]);

  const setRead = useCallback(
    async (ids: string[], read: boolean) => {
      setAlerts((list) => list && list.map((alert) => (ids.includes(alert.id) ? { ...alert, read, needsYou: alert.needsYou && !read } : alert)));
      try {
        await alertsApi.setRead(ids, read);
      } catch (error) {
        toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
      }
      announceAlertsChanged();
    },
    [toast],
  );

  const timing = useSkeletonTiming(alerts === null && !failed);
  return { alerts, failed, retry: () => void load(), setRead, ...timing };
}

export const FILTERS: readonly AlertFilter[] = ['all', 'needs', 'money'];

/** All, Needs you and Money, with counts while there's something to count */
export function AlertTabs({ value, onChange, alerts, counted = true, className }: { value: AlertFilter; onChange: (filter: AlertFilter) => void; alerts: readonly Alert[]; counted?: boolean; className?: string }) {
  const counts: Record<AlertFilter, number | null> = { all: alerts.length, needs: alerts.filter((alert) => alert.needsYou).length, money: null };
  return (
    <div role="group" aria-label={copy.filterLabel} className={cn('relative flex flex-wrap gap-2', className)}>
      <GooeyPill activeKey={value} fill="bg-[#070b19]" />
      {FILTERS.map((option) => {
        const on = option === value;
        const count = counted ? counts[option] : null;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={on}
            data-goo-active={on}
            onClick={() => onChange(option)}
            className={cn('group h-9 rounded-full border px-4 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2', on ? 'border-transparent font-semibold text-white' : 'border-[#e2e4e9] bg-white font-medium text-[#666666] hover:border-[#070b19]')}
          >
            <span className={cn(gooeyLabel, 'gap-1.5')}>
              {copy.filters[option]}
              {Boolean(count) && <span className={cn('rounded-full px-1.5 py-px text-[11px] font-semibold leading-[13px] text-[#070b19]', on ? 'bg-[#eeff00]' : 'bg-white')}>{count}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export const shownFor = (alerts: readonly Alert[], filter: AlertFilter) => alerts.filter((alert) => matches(alert, filter));

export type AlertAction = 'fill' | 'message' | 'open' | 'read' | 'unread' | 'mute';

/** what the ⋯ menu offers for an alert */
export function actionsFor(alert: Alert, staff: boolean): AlertAction[] {
  return [
    ...(!staff && alert.kind === 'cancelled' && alert.needsYou ? ['fill' as const] : []),
    ...(alert.customer.phone ? ['message' as const] : []),
    ...(alert.kind === 'cancelled' ? [] : ['open' as const]),
    alert.read ? ('unread' as const) : ('read' as const),
    ...(!staff && alert.kind === 'cancelled' ? ['mute' as const] : []),
  ];
}

const ICONS: Record<AlertAction, string> = { fill: addCircle, message: chat, open: eye, read: checkRead, unread: checkRead, mute: bellDanger };

export function actionLabel(action: AlertAction, alert: Alert): string {
  const menu = copy.menu;
  if (action === 'message') return menu.message(alert.customer.name.split(' ')[0] ?? alert.customer.name);
  return menu[action];
}

// the ⋯ menu, beside its button. Escape or a press outside closes it
export function AlertMenu({ alert, staff, onPick, onClose }: { alert: Alert; staff: boolean; onPick: (action: AlertAction) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const actions = actionsFor(alert, staff);

  useEffect(() => {
    const menu = ref.current;
    menu?.querySelector<HTMLButtonElement>('button')?.focus();
    const away = (event: PointerEvent) => !menu?.contains(event.target as Node) && onClose();
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      const buttons = [...(menu?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(at + (event.key === 'ArrowDown' ? 1 : buttons.length - 1)) % buttons.length]?.focus();
    };
    // the press that opened it is still going
    const timer = window.setTimeout(() => document.addEventListener('pointerdown', away));
    document.addEventListener('keydown', key);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
    };
  }, [onClose]);

  return (
    <div ref={ref} role="menu" aria-label={copy.options(titleOf(alert, staff))} className="absolute top-full right-0 z-30 mt-1 w-[232px] rounded-[18px] border border-[#e2e4e9] bg-white p-1.5 shadow-[0_12px_32px_rgba(5,13,31,0.14)] motion-safe:animate-dialog-pop">
      {actions.map((action) => (
        <div key={action}>
          {(action === 'read' || action === 'unread') && actions[0] !== action && <hr className="mx-px my-1 border-[#e2e4e9]" />}
          <button
            type="button"
            role="menuitem"
            onClick={() => onPick(action)}
            className="font-body flex h-[42px] w-full items-center gap-3 rounded-[12px] px-3 text-left text-[14px] font-medium transition-colors hover:bg-[#f4f6fa] focus-visible:bg-[#f4f6fa] focus-visible:outline-none"
          >
            <img src={ICONS[action]} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
            <span className={action === 'mute' ? 'text-[#bf2626]' : 'text-[#070b19]'}>{actionLabel(action, alert)}</span>
          </button>
        </div>
      ))}
    </div>
  );
}

/** one alert: the row opens it, ⋯ opens its menu */
export function AlertRow({ alert, staff, selected = false, compact = false, onOpen, onAction }: { alert: Alert; staff: boolean; selected?: boolean; compact?: boolean; onOpen: (alert: Alert) => void; onAction: (alert: Alert, action: AlertAction) => void }) {
  const [menu, setMenu] = useState(false);
  const title = titleOf(alert, staff);
  const closeMenu = useCallback(() => setMenu(false), []);
  return (
    <li className={cn('relative flex items-center rounded-[20px] transition-colors', selected ? 'bg-[#f4f6fa]' : 'hover:bg-[#f9fafb]')}>
      <button
        type="button"
        aria-current={selected || undefined}
        onClick={() => onOpen(alert)}
        className={cn('font-body flex min-w-0 flex-1 items-center gap-3.5 rounded-[20px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-inset', compact ? 'py-3 pr-2 pl-3' : 'py-3.5 pr-2 pl-3.5 lg:py-3')}
      >
        <AlertTile kind={alert.kind} className={compact ? 'h-10 w-10 rounded-[13px]' : undefined} />
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate text-[15px] font-semibold leading-[19px] lg:text-[14px]', alert.kind === 'cancelled' ? 'text-[#bf2626]' : 'text-[#070b19]')}>{title}</span>
          <span className="mt-0.5 block truncate text-[13px] leading-4 text-[#666666] lg:text-[12px]">{lineOf(alert, staff)}</span>
          <span className="mt-1 flex items-center gap-1.5 text-[12px] leading-[15px] text-[#666666] lg:text-[11px]">
            {!alert.read && (
              <>
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#070b19]" />
                <span className="sr-only">{copy.unread}, </span>
              </>
            )}
            {stamp(alert.at)}
          </span>
        </span>
      </button>
      <div className="relative mr-2 shrink-0">
        <button
          type="button"
          aria-label={copy.options(title)}
          aria-haspopup="menu"
          aria-expanded={menu}
          onClick={() => setMenu((open) => !open)}
          className="flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-[#eef0f3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]"
        >
          <img src={dots} alt="" aria-hidden="true" className="h-5 w-5" />
        </button>
        {menu && (
          <AlertMenu
            alert={alert}
            staff={staff}
            onClose={closeMenu}
            onPick={(action) => {
              setMenu(false);
              onAction(alert, action);
            }}
          />
        )}
      </div>
    </li>
  );
}

export function CaughtUp({ className }: { className?: string }) {
  return (
    <div className={cn('font-body flex flex-col items-center px-6 py-14 text-center lg:rounded-[28px] lg:bg-white lg:py-20', className)}>
      <img src={caughtUpArt} alt="" aria-hidden="true" className="h-[150px] w-auto motion-safe:animate-dialog-pop" />
      <h2 className="font-head mt-8 text-[22px] font-semibold leading-8 text-[#070b19]">{copy.caughtUp}</h2>
      <p className="mt-2 max-w-[360px] text-[14px] leading-[18px] text-[#666666] lg:max-w-none">{copy.caughtUpBody}</p>
    </div>
  );
}

/** the round icon buttons beside a title: mark all read, settings */
export function IconButton({ icon, label, onClick, disabled }: { icon: string; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-11 w-11 items-center justify-center rounded-[14px] border border-[#e2e4e9] bg-white transition hover:border-[#070b19] hover:bg-[#fdffe3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 disabled:opacity-50 lg:h-10 lg:w-10 lg:rounded-[12px]"
    >
      <img src={icon} alt="" aria-hidden="true" className="h-5 w-5" />
    </button>
  );
}
