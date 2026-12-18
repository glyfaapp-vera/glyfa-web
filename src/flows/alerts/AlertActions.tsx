import { useCallback, useId, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/Button';
import { ListRowsSkeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useDialog } from '@/components/ui/useDialog';
import { alertsCopy } from '@/data/alertsCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { alertsApi, announceAlertsChanged, type Alert, type SlotAudience, type SlotOffer } from '@/services/alertsApi';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { whatsAppLink } from '../calendar/visitRules';
import { darkAction } from '../services/LifecycleDialogs';
import { clock, dayOf, firstNameOf, minutesOf, visitLength, weekdayLong } from './alertRules';
import type { AlertAction } from './AlertParts';
import arrow from '@/assets/icons/solar-arrow-right.svg';
import calendar from '@/assets/icons/solar-calendar.svg';
import close from '@/assets/icons/solar-close-circle.svg';

const copy = alertsCopy;

/** "Mon 21 Dec · 10:00–11:00am" */
export function visitRange(alert: Alert): string {
  const from = clock(alert.startsAt);
  const to = clock(alert.endsAt);
  const sameHalf = from.slice(-2) === to.slice(-2);
  return `${dayOf(alert.startsAt)} · ${sameHalf ? from.slice(0, -2) : from}–${to}`;
}

/** what the ⋯ menu and the detail buttons do, and the fill sheet they open */
export function useAlertActions({ staff, bookingUrl, setRead }: { staff: boolean; bookingUrl: string | null; setRead: (ids: string[], read: boolean) => Promise<void> }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [filling, setFilling] = useState<Alert | null>(null);

  const run = useCallback(
    async (alert: Alert, action: AlertAction) => {
      switch (action) {
        case 'fill':
          setFilling(alert);
          return;
        case 'message':
          if (alert.customer.phone) window.open(whatsAppLink(alert.customer.phone), '_blank', 'noopener');
          if (!alert.read) void setRead([alert.id], true);
          return;
        case 'open':
          if (!alert.read) void setRead([alert.id], true);
          navigate('/app/calendar');
          return;
        case 'read':
        case 'unread':
          await setRead([alert.id], action === 'read');
          return;
        case 'mute':
          try {
            const settings = await alertsApi.getSettings();
            await alertsApi.saveSettings({ ...settings, types: { ...settings.types, changes: false } });
            announceAlertsChanged();
            toast({
              title: copy.muted,
              topic: 'alerts-mute',
              action: {
                label: copy.undo,
                onClick: () =>
                  void alertsApi
                    .saveSettings({ ...settings, types: { ...settings.types, changes: true } })
                    .then(announceAlertsChanged)
                    .catch((error: unknown) => toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) })),
              },
            });
          } catch (error) {
            toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
          }
      }
    },
    [navigate, setRead, toast],
  );

  const sheet: ReactNode = filling && !staff && (
    <FillSlotSheet
      alert={filling}
      bookingUrl={bookingUrl}
      onClose={() => setFilling(null)}
      onDone={() => {
        void setRead([filling.id], true);
        setFilling(null);
      }}
    />
  );

  return { run, sheet };
}

// M-41.4: offer a freed slot. a sheet on phones, a panel from the right on desktop
function FillSlotSheet({ alert, bookingUrl, onClose, onDone }: { alert: Alert; bookingUrl: string | null; onClose: () => void; onDone: () => void }) {
  const fill = copy.fill;
  const toast = useToast();
  const desktop = useIsDesktop();
  const titleId = useId();
  const { state, retry, showSkeleton } = useLoad<SlotOffer>(() => alertsApi.getSlotOffer(alert.id));
  const [audience, setAudience] = useState<SlotAudience>('waitlist');
  const [busy, setBusy] = useState(false);
  const offer = state.status === 'ready' ? state.data : null;
  const day = weekdayLong(alert.startsAt);
  const count = offer ? (audience === 'waitlist' ? offer.waitlist : audience === 'past' ? offer.past : 0) : 0;
  const options: { key: SlotAudience; title: string; body: string }[] = offer
    ? [
        { key: 'waitlist', title: fill.waitlist, body: fill.waitlistBody(offer.waitlist, day) },
        { key: 'past', title: fill.past(alert.service), body: fill.pastBody(offer.past) },
        ...(bookingUrl ? [{ key: 'link' as const, title: fill.link, body: fill.linkBody }] : []),
      ]
    : [];

  async function send() {
    if (audience === 'link') {
      if (!bookingUrl) return;
      try {
        await navigator.clipboard.writeText(bookingUrl);
        toast({ title: fill.copied });
        onDone();
      } catch (error) {
        toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
      }
      return;
    }
    setBusy(true);
    try {
      const sent = await alertsApi.offerSlot(alert.id, audience);
      toast({ title: fill.sent(sent) });
      onDone();
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
      setBusy(false);
    }
  }

  return (
    <dialog
      {...useDialog(true, () => !busy && onClose())}
      aria-labelledby={titleId}
      className={cn(
        'border-0 bg-white p-0 backdrop:bg-[#0a0d1a]/40 motion-safe:backdrop:animate-backdrop-in',
        'mx-0 mt-auto mb-0 w-full max-w-none rounded-t-[28px] motion-safe:animate-sheet',
        'lg:my-0 lg:mr-0 lg:ml-auto lg:h-dvh lg:max-h-none lg:w-[460px] lg:rounded-t-none lg:rounded-l-[28px] motion-safe:lg:animate-drawer',
      )}
    >
      <form
        className="font-body flex min-h-full flex-col gap-[22px] px-6 pt-3 pb-[calc(2.25rem+env(safe-area-inset-bottom))] lg:gap-6 lg:p-8"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <span aria-hidden="true" className="h-1 w-10 self-center rounded-full bg-[#e2e4e9] lg:hidden" />
        <div>
          <div className="flex items-start justify-between gap-3">
            <h2 id={titleId} className="font-head text-[24px] font-semibold leading-9 text-[#070b19]">
              {fill.title(day, clock(alert.startsAt))}
            </h2>
            {desktop && (
              <button type="button" aria-label={copy.close} onClick={onClose} disabled={busy} className="-mr-1 rounded-full p-1 transition hover:bg-[#f4f6fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
                <img src={close} alt="" aria-hidden="true" className="h-6 w-6" />
              </button>
            )}
          </div>
          <p className="mt-1.5 text-[14px] leading-[17px] text-[#666666]">{fill.body(firstNameOf(alert.customer.name))}</p>
        </div>

        <div className="flex items-center gap-3.5 py-1">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-[#f4f6fa]">
            <img src={calendar} alt="" aria-hidden="true" className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold leading-[18px] text-[#070b19]">{visitRange(alert)}</span>
            <span className="mt-0.5 block text-[13px] leading-4 text-[#666666]">{fill.length(visitLength(minutesOf(alert)), alert.staffName)}</span>
          </span>
        </div>

        <fieldset>
          <legend className="mb-3 text-[13px] font-medium text-[#666666]">{fill.offerTo}</legend>
          {state.status === 'failed' ? (
            <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={retry} />
          ) : !offer ? (
            showSkeleton && <ListRowsSkeleton rows={3} withPill={false} />
          ) : (
            <div className="overflow-hidden rounded-[20px] border-[1.5px] border-[#e2e4e9]">
              {options.map((option) => (
                <label key={option.key} className="flex cursor-pointer items-center gap-3 border-b border-[#eef0f3] px-4 py-3.5 last:border-b-0 has-[:focus-visible]:bg-[#f4f6fa]">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold leading-[18px] text-[#070b19]">{option.title}</span>
                    <span className="mt-0.5 block text-[13px] leading-4 text-[#666666]">{option.body}</span>
                  </span>
                  <input type="radio" name="audience" value={option.key} checked={audience === option.key} disabled={busy} onChange={() => setAudience(option.key)} className="peer sr-only" />
                  <span aria-hidden="true" className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#d0d5dd] transition-colors peer-checked:border-[#070b19] peer-checked:bg-[#070b19] peer-checked:[&>span]:scale-100">
                    <span className="h-2 w-2 scale-0 rounded-full bg-[#eeff00] transition-transform" />
                  </span>
                </label>
              ))}
            </div>
          )}
        </fieldset>

        <Button type="submit" variant="outline" loading={busy} disabled={!offer} className={cn(darkAction, 'mt-auto w-full gap-2.5 lg:mt-2')}>
          {audience === 'link' ? fill.copy : fill.send(count)}
          {audience !== 'link' && <img src={arrow} alt="" aria-hidden="true" className="h-5 w-5 invert" />}
        </Button>
      </form>
    </dialog>
  );
}
