import './bell.css';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { BellIcon } from '@/components/app/NavIcons';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { alertsCopy } from '@/data/alertsCopy';
import { navCopy } from '@/data/homeCopy';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import type { Alert, AlertFilter } from '@/services/alertsApi';
import { useAlertActions } from './AlertActions';
import { AlertTabs, CaughtUp, IconButton, shownFor, useAlerts } from './AlertParts';
import { AlertList } from './AlertsPage';
import { lightAction } from '../services/LifecycleDialogs';
import arrow from '@/assets/icons/solar-arrow-right.svg';
import checkRead from '@/assets/icons/solar-check-read.svg';
import settingsIcon from '@/assets/icons/solar-settings.svg';

const copy = alertsCopy;
/** matches bell-panel-out in bell.css */
const CLOSE_MS = 220;

type PanelState = 'closed' | 'open' | 'closing';

/** owners count what waits on them, staff what they haven't read */
export const badgeCount = (alerts: readonly Alert[], staff: boolean) => alerts.filter((alert) => !alert.read && (staff || alert.needsYou)).length;

// the header's bell: the Alerts page on phones, a popover on desktop (M-41.1)
export function AlertsBell({ staff, bookingUrl }: { staff: boolean; bookingUrl: string | null }) {
  const navigate = useNavigate();
  const toast = useToast();
  const desktop = useIsDesktop();
  const ref = useRef<HTMLDivElement>(null);
  const [panel, setPanel] = useState<PanelState>('closed');
  const open = panel === 'open';
  // bumped on each press so the swing plays again
  const [rings, setRings] = useState(0);
  const closeTimer = useRef<number | undefined>(undefined);
  const [filter, setFilter] = useState<AlertFilter>(staff ? 'all' : 'needs');
  const { alerts, setRead } = useAlerts();
  const { run, sheet } = useAlertActions({ staff, bookingUrl, setRead });
  const count = alerts ? badgeCount(alerts, staff) : 0;
  const shown = alerts ? shownFor(alerts, filter) : [];

  function setOpen(next: boolean) {
    window.clearTimeout(closeTimer.current);
    if (next) return setPanel('open');
    setPanel((was) => (was === 'closed' ? was : 'closing'));
    closeTimer.current = window.setTimeout(() => setPanel('closed'), CLOSE_MS);
  }

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  useEffect(() => {
    if (!open) return;
    const box = ref.current;
    // the fill sheet is a dialog outside the popover: a press in it doesn't close the popover
    const away = (event: PointerEvent) => !box?.contains(event.target as Node) && !(event.target as Element).closest?.('dialog') && setOpen(false);
    const key = (event: KeyboardEvent) => event.key === 'Escape' && !document.querySelector('dialog[open]') && setOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
    };
  }, [open]);

  function go(path: string, state?: unknown) {
    setOpen(false);
    navigate(path, state ? { state } : undefined);
  }

  async function markAll() {
    if (!alerts) return;
    const ids = alerts.filter((alert) => !alert.read).map((alert) => alert.id);
    await setRead(ids, true);
    toast({ title: copy.markedAll, topic: 'alerts-read', action: { label: copy.undo, onClick: () => void setRead(ids, false) } });
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={count ? `${navCopy.notifications}, ${count}` : navCopy.notifications}
        aria-haspopup={desktop ? 'dialog' : undefined}
        aria-expanded={desktop ? open : undefined}
        onClick={() => {
          setRings((n) => n + 1);
          if (desktop) setOpen(!open);
          else navigate('/app/alerts');
        }}
        className={cn(
          'relative flex h-8 w-8 items-center justify-center rounded-full border border-[#e4e7ec] text-[#344054] transition hover:border-[#0b0f19] hover:bg-[#fdffe3] hover:text-[#0b0f19] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2',
          open && 'border-[#0b0f19] bg-[#fdffe3] text-[#0b0f19]',
        )}
      >
        <span key={rings} className={cn('flex', rings > 0 && 'bell-ring')}>
          <BellIcon />
        </span>
        {count > 0 && (
          <span aria-hidden="true" className="font-body absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-white bg-[#d92d20] px-[3px] text-[9px] font-bold leading-none text-white motion-safe:animate-dialog-pop">
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>

      {panel !== 'closed' && desktop && (
        <div
          role="dialog"
          aria-label={copy.title}
          inert={panel === 'closing' || undefined}
          className={cn('bell-panel font-body absolute top-full right-0 z-50 mt-3 w-[400px] rounded-[28px] border border-[#eef0f3] bg-white p-5 shadow-[0_24px_48px_rgba(5,13,31,0.16)]', panel === 'closing' && 'bell-closing')}
        >
          <div className="bell-part flex items-center justify-between gap-3">
            <h2 className="font-head text-[20px] font-semibold text-[#070b19]">{staff ? copy.mine : copy.title}</h2>
            <div className="flex gap-2">
              <IconButton icon={checkRead} label={copy.markAll} onClick={() => void markAll()} disabled={!alerts?.some((alert) => !alert.read)} />
              {!staff && <IconButton icon={settingsIcon} label={copy.settings} onClick={() => go('/app/alerts/settings')} />}
            </div>
          </div>
          {alerts && !staff && <AlertTabs value={filter} onChange={setFilter} alerts={alerts} className="bell-part mt-4 [&>button]:h-8 [&>button]:px-3.5 [--bell-i:1]" />}
          <div className="bell-part bell-rows -mx-2 mt-3 max-h-[min(420px,60dvh)] overflow-y-auto">
            {alerts &&
              (shown.length ? (
                <AlertList
                  alerts={shown.slice(0, 4)}
                  staff={staff}
                  compact
                  onOpen={(alert) => {
                    if (!alert.read) void setRead([alert.id], true);
                    go('/app/alerts', { alertId: alert.id });
                  }}
                  onAction={(alert, action) => {
                    if (action === 'open') setOpen(false);
                    void run(alert, action);
                  }}
                />
              ) : (
                <CaughtUp className="py-8 [&_img]:h-[96px] [&_h2]:mt-4 [&_h2]:text-[18px]" />
              ))}
          </div>
          <Button variant="outline" fullWidth onClick={() => go('/app/alerts')} className={cn(lightAction, 'bell-part mt-3 h-11 [--bell-i:6] gap-2.5 lg:h-11 lg:rounded-[14px] lg:text-[14px]')}>
            {copy.seeAllAlerts}
            <img src={arrow} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
          </Button>
        </div>
      )}
      {sheet}
    </div>
  );
}
