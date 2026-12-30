import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { Switch } from '@/components/ui/Switch';
import { useDialog } from '@/components/ui/useDialog';
import { lifecycleCopy } from '@/data/lifecycleCopy';
import { addDays, dateKey } from '@/lib/availability';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { serviceApi, type ListedService, type ServicePause } from '@/services/serviceApi';
import { backDay, backOnDay, PAUSE_LENGTHS, resumeDay, type PauseLength } from './lifecycleRules';
import { formatNaira } from './serviceRules';
import retireArt from '@/assets/illustrations/retire.svg';
import archive from '@/assets/icons/solar-archive.svg';
import calendar from '@/assets/icons/solar-calendar.svg';
import calendarMuted from '@/assets/icons/solar-calendar-muted.svg';
import close from '@/assets/icons/solar-close-circle.svg';
import danger from '@/assets/icons/solar-danger-danger.svg';
import infoMuted from '@/assets/icons/solar-info-muted.svg';
import pause from '@/assets/icons/solar-pause-circle.svg';
import pen from '@/assets/icons/solar-pen.svg';
import trash from '@/assets/icons/solar-trash-danger.svg';
import trashDark from '@/assets/icons/solar-trash.svg';
import wallet from '@/assets/icons/solar-wallet.svg';
import upload from '@/assets/icons/solar-upload.svg';

export type ServiceAction = 'edit' | 'details' | 'costs' | 'pause' | 'resume' | 'retire' | 'delete';

/** the design's buttons: 18px corners, dark or outlined, with the shared hover */
export const darkAction = cn(darkButtonClass, 'h-[52px] rounded-[18px] text-[15px] lg:h-[50px] lg:rounded-[16px]');
export const lightAction = 'h-[52px] rounded-[18px] border-[1.5px] border-[#e2e4e9] text-[15px] lg:h-[50px] lg:rounded-[16px]';

// X-06.2: the ⋯ menu, beside its button. Escape or a press outside closes it
export function ServiceMenu({ service, onPick, onClose }: { service: ListedService; onPick: (action: ServiceAction) => void; onClose: () => void }) {
  const copy = lifecycleCopy.menu;
  const ref = useRef<HTMLDivElement>(null);
  const items: { action: ServiceAction; icon: string; label: string; danger?: boolean }[] = [
    { action: 'edit', icon: pen, label: copy.edit },
    { action: 'details', icon: upload, label: copy.details },
    { action: 'costs', icon: wallet, label: copy.costs },
    ...(serviceApi.canPause ? [service.pause ? { action: 'resume' as const, icon: pause, label: copy.resume } : { action: 'pause' as const, icon: pause, label: copy.pause }] : []),
    { action: 'retire', icon: archive, label: copy.retire },
    ...(serviceApi.canDelete ? [{ action: 'delete' as const, icon: trash, label: copy.delete, danger: true }] : []),
  ];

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
    <div ref={ref} role="menu" aria-label={lifecycleCopy.list.options(service.name)} className="absolute top-full right-0 z-30 mt-1 w-[248px] rounded-[18px] border border-[#e2e4e9] bg-white p-1.5 shadow-[0_12px_32px_rgba(5,13,31,0.14)] motion-safe:animate-dialog-pop">
      {items.map((item) => (
        <div key={item.action}>
          {item.danger && <hr className="mx-px my-0 border-[#e2e4e9]" />}
          <button
            type="button"
            role="menuitem"
            onClick={() => onPick(item.action)}
            className="font-body flex h-[42px] w-full items-center gap-3 rounded-[12px] px-3 text-left text-[14px] font-medium transition-colors hover:bg-[#f4f6fa] focus-visible:bg-[#f4f6fa] focus-visible:outline-none"
          >
            <img src={item.icon} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
            <span className={item.danger ? 'text-[#bf2626]' : 'text-[#070b19]'}>{item.label}</span>
          </button>
        </div>
      ))}
    </div>
  );
}

// X-06.3: a sheet on phones, a panel from the right on desktop
export function PauseSheet({ service, busy, onPause, onClose }: { service: ListedService; busy: boolean; onPause: (pause: ServicePause) => void; onClose: () => void }) {
  const copy = lifecycleCopy.pause;
  const desktop = useIsDesktop();
  const titleId = useId();
  const dateInput = useRef<HTMLInputElement>(null);
  const [today] = useState(() => dateKey(new Date()));
  const [length, setLength] = useState<PauseLength>('week');
  const [picked, setPicked] = useState(() => addDays(today, 21));
  const [showBack, setShowBack] = useState(true);
  const until = resumeDay(length, picked, today);
  const day = backDay(until);

  function pickDate() {
    setLength('date');
    try {
      dateInput.current?.showPicker();
    } catch {
      dateInput.current?.focus();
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
          onPause({ until, showBack });
        }}
      >
        <span aria-hidden="true" className="h-1 w-10 rounded-full bg-[#e2e4e9] lg:hidden" />
        <div>
          <div className="flex items-start justify-between gap-3">
            <h2 id={titleId} className="font-head text-[24px] font-semibold leading-9 text-[#070b19]">
              {copy.title(service.name)}
            </h2>
            {desktop && (
              <button type="button" aria-label={copy.close} onClick={onClose} disabled={busy} className="-mr-1 rounded-full p-1 transition hover:bg-[#f4f6fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
                <img src={close} alt="" aria-hidden="true" className="h-6 w-6" />
              </button>
            )}
          </div>
          <p className="mt-1.5 text-[14px] leading-[17px] text-[#666666]">{copy.description}</p>
        </div>

        <fieldset>
          <legend className="mb-3 text-[13px] font-medium text-[#666666]">{copy.length}</legend>
          <div className="relative flex flex-wrap gap-2">
            <GooeyPill activeKey={length} fill="bg-[#070b19]" />
            {PAUSE_LENGTHS.map((option) => {
              const on = option === length;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={on}
                  data-goo-active={on}
                  disabled={busy}
                  onClick={() => (option === 'date' ? pickDate() : setLength(option))}
                  className={cn('group h-[34px] rounded-full border px-4 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2', on ? 'border-transparent font-semibold text-white' : 'border-[#e2e4e9] font-medium text-[#666666] hover:border-[#070b19]')}
                >
                  <span className={gooeyLabel}>{copy.lengths[option]}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* the whole card opens the device's own date picker */}
        <label className="relative flex min-h-[75px] cursor-pointer items-center gap-3.5 rounded-[18px] border-[1.5px] border-[#070b19] p-4 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#070b19] has-[:focus-visible]:ring-offset-2">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-[#f6ff99]">
            <img src={calendar} alt="" aria-hidden="true" className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12px] font-medium leading-[15px] text-[#666666]">{copy.backOn}</span>
            <span className="mt-0.5 block text-[15px] font-semibold leading-[18px] text-[#070b19]">{backOnDay(until)}</span>
          </span>
          <img src={pen} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
          <input
            ref={dateInput}
            type="date"
            aria-label={copy.changeDate}
            value={until}
            min={addDays(today, 1)}
            disabled={busy}
            onClick={(event) => {
              event.preventDefault();
              pickDate();
            }}
            onChange={(event) => {
              if (!event.target.value) return;
              setPicked(event.target.value);
              setLength('date');
            }}
            className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
          />
        </label>

        <div className="flex items-center gap-3.5">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold leading-[18px] text-[#070b19]">{copy.showBack(day)}</p>
            <p className="mt-0.5 text-[13px] leading-4 text-[#666666]">{copy.showBackBody}</p>
          </div>
          <Switch size="lg" checked={showBack} disabled={busy} label={copy.showBack(day)} onChange={setShowBack} />
        </div>

        {Boolean(service.upcoming) && (
          <p className="flex gap-2.5 text-[13px] italic leading-4 text-[#666666]">
            <img src={calendarMuted} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
            {copy.booked(service.upcoming!)}
          </p>
        )}

        <Button type="submit" variant="outline" fullWidth loading={busy} className={cn(darkAction, 'lg:mt-auto')}>
          {copy.submit(day)}
          <img src={pause} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
        </Button>
      </form>
    </dialog>
  );
}

/** the design's centred card, on both sizes */
function Card({ art, title, body, onClose, children }: { art: ReactNode; title: string; body: string; onClose: () => void; children: ReactNode }) {
  const titleId = useId();
  const bodyId = useId();
  return (
    <dialog
      {...useDialog(true, onClose)}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      className="m-auto w-[calc(100%-48px)] max-w-[342px] rounded-[32px] border-0 bg-white p-0 shadow-[0_16px_40px_rgba(5,13,31,0.22)] backdrop:bg-[#0a0d1a]/40 motion-safe:animate-dialog-pop motion-safe:backdrop:animate-backdrop-in lg:max-w-[420px]"
    >
      <div className="font-body flex flex-col items-center gap-[18px] px-6 py-7 text-center">
        {art}
        <h2 id={titleId} className="font-head text-[22px] font-semibold leading-[33px] break-words text-[#070b19]">
          {title}
        </h2>
        <p id={bodyId} className="-mt-1 text-[14px] leading-[17px] text-[#666666]">
          {body}
        </p>
        {children}
      </div>
    </dialog>
  );
}

const Tile = ({ icon }: { icon: string }) => (
  <span className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-[#fff0f0]">
    <img src={icon} alt="" aria-hidden="true" className="h-7 w-7" />
  </span>
);

interface AskProps {
  service: ListedService;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

// X-06.5
export function RetireDialog({ service, busy, onConfirm, onClose }: AskProps) {
  const copy = lifecycleCopy.retire;
  // the list may not know. retiring keeps them either way
  const [upcoming, setUpcoming] = useState(service.upcoming);
  useEffect(() => {
    if (service.upcoming !== null) return;
    let cancelled = false;
    serviceApi.countUpcoming(service.id).then(
      (count) => !cancelled && setUpcoming(count),
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [service]);

  return (
    <Card art={<img src={retireArt} alt="" aria-hidden="true" className="h-[119px] w-[140px] lg:h-[128px] lg:w-[150px]" />} title={copy.title(service.name)} body={copy.body} onClose={() => !busy && onClose()}>
      {upcoming !== 0 && (
        <p className="flex w-full items-center gap-3 rounded-[16px] px-4 py-3.5 text-left text-[13px] font-medium leading-4 text-[#070b19]">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-white">
            <img src={calendar} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
          </span>
          {copy.kept(upcoming, formatNaira(service.price))}
        </p>
      )}
      {!serviceApi.canRestore && <p className="text-[13px] font-medium leading-4 text-[#070b19]">{copy.noWayBack}</p>}
      <div className="grid w-full grid-cols-2 gap-2.5">
        <Button variant="outline" className={lightAction} disabled={busy} onClick={onClose}>
          {copy.keep}
        </Button>
        <Button variant="outline" className={darkAction} loading={busy} onClick={onConfirm}>
          {copy.confirm}
        </Button>
      </div>
    </Card>
  );
}

// X-06.6: stacked on phones, side by side on desktop
export function CannotDeleteDialog({ service, onRetire, onClose }: { service: ListedService; onRetire: () => void; onClose: () => void }) {
  const copy = lifecycleCopy.blocked;
  const body = service.past ? copy.past(service.past, service.name) : copy.upcoming(service.upcoming ?? 0, service.name);
  return (
    <Card art={<Tile icon={danger} />} title={copy.title} body={body} onClose={onClose}>
      <p className="flex w-full gap-2.5 text-left text-[13px] italic leading-4 text-[#666666]">
        <img src={infoMuted} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
        {copy.note}
      </p>
      <div className="flex w-full flex-col gap-2.5 lg:flex-row-reverse">
        <Button variant="outline" fullWidth className={darkAction} onClick={onRetire}>
          {copy.retire}
          <img src={archive} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
        </Button>
        <Button variant="outline" fullWidth className={lightAction} onClick={onClose}>
          {copy.cancel}
        </Button>
      </div>
    </Card>
  );
}

// ours: deleting can't be undone
export function DeleteDialog({ service, busy, onConfirm, onClose }: AskProps) {
  const copy = lifecycleCopy.remove;
  return (
    <Card art={<Tile icon={trash} />} title={copy.title(service.name)} body={copy.body} onClose={() => !busy && onClose()}>
      <div className="grid w-full grid-cols-2 gap-2.5">
        <Button variant="outline" className={lightAction} disabled={busy} onClick={onClose}>
          {copy.keep}
        </Button>
        <Button variant="outline" className={cn(lightAction, 'border-[#bf2626] bg-[#bf2626] text-white hover:text-[#070b19] [&_img]:invert [&_img]:transition hover:[&_img]:invert-0')} loading={busy} onClick={onConfirm}>
          <img src={trashDark} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
          {copy.confirm}
        </Button>
      </div>
    </Card>
  );
}
