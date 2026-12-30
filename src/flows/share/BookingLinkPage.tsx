import { useEffect, useId, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { TweenNumber } from '@/components/effects/TweenNumber';
import { Button } from '@/components/ui/Button';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { useToast } from '@/components/ui/Toast';
import { useDialog } from '@/components/ui/useDialog';
import { bookingLinkCopy } from '@/data/bookingLinkCopy';
import { addDays, dateKey, parseDateKey } from '@/lib/availability';
import { LINK_PREFIX, shownLink } from '@/lib/bookingLink';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { usePageTitle } from '@/pages/app/usePageTitle';
import { AuthApiError } from '@/services/authTypes';
import { bookingLinkApi, tidyName, validName, type BookingLink, type BookingPause, type LinkStats, type NameCheck } from '@/services/bookingLinkApi';
import { DarkChoices, Initial, TileRow } from '../commission/CommissionParts';
import { BackButton } from '../commission/PersonRatePage';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { darkAction, lightAction } from '../services/LifecycleDialogs';
import { backDay } from '../services/lifecycleRules';
import { useShareActions } from './useShareActions';
import calendarIcon from '@/assets/icons/solar-calendar.svg';
import calendarMuted from '@/assets/icons/solar-calendar-muted.svg';
import chat from '@/assets/icons/solar-chat-round-dots.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import checkSuccess from '@/assets/icons/solar-check-circle-success.svg';
import chevronRight from '@/assets/icons/solar-chevron-right.svg';
import clockMuted from '@/assets/icons/solar-clock-circle.svg';
import close from '@/assets/icons/solar-close-circle.svg';
import copyIcon from '@/assets/icons/solar-copy.svg';
import danger from '@/assets/icons/solar-danger-small.svg';
import eye from '@/assets/icons/solar-eye.svg';
import linkIcon from '@/assets/icons/solar-link.svg';
import pauseIcon from '@/assets/icons/solar-pause-circle.svg';
import pen from '@/assets/icons/solar-pen.svg';
import restart from '@/assets/icons/solar-restart.svg';
import shareIcon from '@/assets/icons/solar-share.svg';

const copy = bookingLinkCopy.page;
const PATH = '/app/booking-link/link';

const weekdayDay = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
/** "Mon 4 Jan" */
const shortDate = (key: string) => weekdayDay.format(parseDateKey(key)).replace(',', '');

// M-17b.1 to 17b.5: the owner's link. owner only
export function BookingLinkPage() {
  const { business } = useAppData();
  const { step } = useParams();
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  if (step !== undefined && step !== 'name') return <NotFoundPage embedded />;
  return <OwnerLink naming={step === 'name'} />;
}

function OwnerLink({ naming }: { naming: boolean }) {
  const navigate = useNavigate();
  const toast = useToast();
  const desktop = useIsDesktop();
  const renamed = Boolean((useLocation().state as { renamed?: boolean } | null)?.renamed);
  const { state, retry, showSkeleton, showContent } = useLoad<BookingLink>(() => bookingLinkApi.getLink());
  const [link, setLink] = useState<BookingLink | null>(null);
  const [pausing, setPausing] = useState(false);
  const [busy, setBusy] = useState(false);
  usePageTitle(copy.title);
  const current = link ?? (state.status === 'ready' ? state.data : null);

  if (naming && !desktop && current) return <NameStep link={current} onSaved={(next) => setLink(next)} />;

  async function change(run: () => Promise<BookingLink>, done: string, undo?: () => Promise<BookingLink>) {
    setBusy(true);
    try {
      setLink(await run());
      setPausing(false);
      toast({ title: done, topic: 'booking-link', ...(undo && { action: { label: copy.undo, onClick: () => void change(undo, copy.resumed) } }) });
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
    }
    setBusy(false);
  }

  const header = (
    <>
      <BackButton label={copy.back} onClick={() => navigate('/app/booking-link')} />
      {desktop && (
        <div className="-mt-1.5">
          <h1 className="font-head text-[32px] font-semibold leading-[48px] text-[#070b19]">{copy.title}</h1>
          <p className="font-body mt-1 text-[15px] text-[#666666]">{copy.description}</p>
        </div>
      )}
    </>
  );

  if (!current || !showContent) {
    return (
      <div className="flex flex-col gap-6 lg:pt-2">
        {header}
        {state.status === 'failed' ? <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={retry} /> : showSkeleton && <ListRowsSkeleton rows={4} withPill={false} />}
      </div>
    );
  }

  const { pause } = current;
  const togglePause = (on: boolean) => (on ? void change(() => bookingLinkApi.resume(), copy.resumed) : setPausing(true));
  const settings = (
    <ul className="font-body overflow-hidden rounded-[24px] bg-white">
      <li>
        <button type="button" onClick={() => navigate(`${PATH}/name`)} className="flex min-h-[77px] w-full items-center gap-3.5 p-[18px] text-left transition-colors hover:bg-[#fdffe3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#070b19]">
          <TileRow icon={pen} title={bookingLinkCopy.name.title} text="" trailing={<img src={chevronRight} alt="" aria-hidden="true" className="h-4 w-4" />} />
        </button>
      </li>
      <li className="flex min-h-[77px] items-center gap-3.5 p-[18px]">
        <TileRow icon={calendarIcon} title={copy.takingBookings} text={pause ? copy.paused(pause.until ? shortDate(pause.until) : null) : ''} trailing={<Switch size="lg" checked={!pause} disabled={busy} label={copy.takingBookings} onChange={togglePause} />} />
      </li>
      {desktop && (
        <li>
          <button type="button" onClick={() => navigate('/app/booking-link/share')} className="flex min-h-[77px] w-full items-center gap-3.5 p-[18px] text-left transition-colors hover:bg-[#fdffe3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#070b19]">
            <TileRow icon={chat} title={copy.tell} text="" trailing={<img src={chevronRight} alt="" aria-hidden="true" className="h-4 w-4" />} />
          </button>
        </li>
      )}
    </ul>
  );
  const forwarding = current.previous && (
    <div className="font-body flex min-h-[76px] items-center gap-3.5 rounded-[22px] bg-[#f6ff99] p-[18px] lg:bg-white">
      <TileRow icon={restart} title={copy.stillWorks(shownLink(current.previous.slug))} text={copy.forwards(backDay(current.previous.until))} />
    </div>
  );

  return (
    <div className="animate-step flex flex-col gap-6 lg:pt-2">
      {header}
      <SkeletonReveal className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-5">
        <div className="flex min-w-0 flex-col gap-6 lg:gap-3">
          <LinkCard link={current} renamed={renamed} desktop={desktop} />
          {forwarding}
          {renamed && !desktop ? (
            <button type="button" onClick={() => navigate('/app/booking-link/share')} className="font-body flex min-h-[76px] items-center gap-3.5 rounded-[24px] bg-white p-[18px] text-left transition-colors hover:bg-[#fdffe3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
              <TileRow icon={chat} title={copy.tellTitle} text={copy.tellBody} trailing={<img src={chevronRight} alt="" aria-hidden="true" className="h-4 w-4" />} />
            </button>
          ) : (
            current.stats && <Stats stats={current.stats} />
          )}
          {!desktop && settings}
        </div>
        {desktop && (
          <div className="flex flex-col gap-3">
            <h2 className="font-body text-[13px] font-medium text-[#666666]">{copy.settings}</h2>
            {settings}
          </div>
        )}
      </SkeletonReveal>
      {naming && desktop && <NameDialog link={current} onSaved={(next) => setLink(next)} onClose={() => navigate(PATH, { replace: true })} />}
      {pausing && (
        <PauseSheet
          busy={busy}
          onClose={() => setPausing(false)}
          onPause={(next) => void change(() => bookingLinkApi.pause(next), bookingLinkCopy.pause.done(next.until ? shortDate(next.until) : null), () => bookingLinkApi.resume())}
        />
      )}
    </div>
  );
}

const Rings = () => (
  <svg aria-hidden="true" viewBox="0 0 260 260" className="pointer-events-none absolute -top-[120px] -right-[60px] h-[260px] w-[260px] text-white/[0.06] lg:right-10">
    {[40, 70, 100, 128].map((r) => (
      <circle key={r} cx="130" cy="130" r={r} fill="none" stroke="currentColor" strokeWidth="1.5" />
    ))}
  </svg>
);

function LinkCard({ link, renamed, desktop }: { link: BookingLink; renamed: boolean; desktop: boolean }) {
  const navigate = useNavigate();
  const { copyLink, openPage } = useShareActions(link.slug);
  const small = 'font-body inline-flex h-[34px] items-center gap-1.5 rounded-[12px] px-3.5 text-[13px] font-semibold transition active:scale-95 motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eeff00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#070b19]';
  const status = link.pause ? copy.paused(link.pause.until ? shortDate(link.pause.until) : null) : renamed ? copy.newLive : copy.taking;
  return (
    <section className="font-body relative overflow-hidden rounded-[26px] bg-[#070b19] p-[22px] text-white lg:rounded-[24px] lg:p-6">
      <Rings />
      <div className="relative flex items-center justify-between">
        <p className="flex items-center gap-2 text-[13px] font-medium text-white/60">
          <span aria-hidden="true" className={cn('h-2 w-2 rounded-full', link.pause ? 'bg-white/40' : 'bg-[#eeff00] motion-safe:animate-pulse')} />
          {status}
        </p>
        {!desktop && <img src={linkIcon} alt="" aria-hidden="true" className="h-5 w-5 invert" />}
      </div>
      <p className="relative mt-[18px] lg:mt-6 lg:flex lg:items-baseline lg:gap-2">
        <span className="block text-[15px] text-white/60 lg:inline">{LINK_PREFIX}</span>
        <span className="font-head block text-[26px] font-semibold leading-[39px] break-all lg:inline">{link.slug}</span>
      </p>
      <div className="relative mt-[18px] flex flex-wrap gap-2">
        <button type="button" onClick={() => void copyLink()} className={cn(small, 'bg-[#eeff00] text-[#070b19] hover:bg-[#f6ff99]')}>
          <img src={copyIcon} alt="" aria-hidden="true" className="h-4 w-4" />
          {desktop ? copy.copyLink : copy.copy}
        </button>
        <button type="button" onClick={() => navigate('/app/booking-link/share')} className={cn(small, 'bg-white/[0.14] text-white hover:bg-white/25')}>
          <img src={shareIcon} alt="" aria-hidden="true" className="h-4 w-4 invert" />
          {copy.share}
        </button>
        <button type="button" aria-label={copy.preview} onClick={openPage} className={cn(small, 'bg-white/[0.14] text-white hover:bg-white/25')}>
          <img src={eye} alt="" aria-hidden="true" className="h-4 w-4 invert" />
          {desktop && copy.preview}
        </button>
      </div>
    </section>
  );
}

function Stats({ stats: link }: { stats: LinkStats }) {
  const most = Math.max(1, ...link.opensByWeek);
  const rate = link.opens > 0 ? Math.round((link.booked / link.opens) * 100) : 0;
  return (
    <div className="font-body grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-3">
      <section className="relative flex min-h-[138px] flex-col overflow-hidden rounded-[22px] bg-[#f6ff99] p-[18px] lg:flex-row lg:items-end lg:gap-6 lg:p-5">
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-[60%] bg-[radial-gradient(circle,rgba(7,11,25,0.12)_1.2px,transparent_1.6px)] bg-[length:12px_12px] [mask-image:linear-gradient(to_left,black,transparent)]" />
        <div className="relative">
          <h2 className="text-[13px] font-medium text-[#666666]">{copy.opens}</h2>
          <p className="font-head mt-2.5 text-[24px] font-semibold leading-9 text-[#070b19]">
            <TweenNumber value={link.opens} format={String} />
          </p>
          <p className="hidden text-[12px] text-[#666666] lg:block">{copy.thisMonth}</p>
        </div>
        <div aria-hidden="true" className="relative mt-2.5 flex h-[30px] items-end gap-[5px] lg:mt-0 lg:h-14 lg:w-[120px]">
          {link.opensByWeek.map((count, index) => (
            <span key={index} className={cn('flex-1 origin-bottom motion-safe:animate-[bar-rise_0.6s_ease-out_both]', index === link.opensByWeek.length - 1 ? 'bg-[#070b19]' : 'bg-[#0a0f1a]/15')} style={{ height: `${Math.max(15, (count / most) * 100)}%`, animationDelay: `${index * 60}ms` }} />
          ))}
        </div>
      </section>
      <section className="flex min-h-[138px] flex-col rounded-[22px] bg-white p-[18px] lg:p-5">
        <h2 className="text-[13px] font-medium text-[#666666]">{copy.booked}</h2>
        <p className="font-head mt-2.5 text-[24px] font-semibold leading-9 text-[#070b19]">
          <TweenNumber value={link.booked} format={String} />
        </p>
        <span className="mt-auto self-start rounded-full bg-[#e5f7eb] px-2 py-[3px] text-[12px] font-semibold text-[#147a3d]">{copy.rate(rate)}</span>
      </section>
    </div>
  );
}

/** the name the owner is typing, checked once they pause */
function useNameCheck(slug: string) {
  const [typed, setTyped] = useState('');
  const name = tidyName(typed);
  const [check, setCheck] = useState<{ name: string; result: NameCheck } | null>(null);
  useEffect(() => {
    if (!name || name === slug) return;
    let current = true;
    const timer = window.setTimeout(() => {
      bookingLinkApi.checkName(name).then(
        (result) => current && setCheck({ name, result }),
        () => undefined,
      );
    }, 300);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [name, slug]);
  const result = name === slug ? null : check?.name === name ? check.result : null;
  const status: 'empty' | 'same' | 'checking' | NameCheck['status'] = !name ? 'empty' : name === slug ? 'same' : !validName(name) ? 'invalid' : (result?.status ?? 'checking');
  return { typed, setTyped, name, status, suggestions: result?.status === 'taken' ? result.suggestions : [] };
}

function NameForm({ link, inDialog, onSaved, onCancel }: { link: BookingLink; inDialog: boolean; onSaved: (link: BookingLink) => void; onCancel: () => void }) {
  const text = bookingLinkCopy.name;
  const navigate = useNavigate();
  const toast = useToast();
  const { business, reload } = useAppData();
  const id = useId();
  const { typed, setTyped, name, status, suggestions } = useNameCheck(link.slug);
  const [saving, setSaving] = useState(false);
  const bad = status === 'taken' || status === 'invalid';

  async function save() {
    setSaving(true);
    try {
      const next = await bookingLinkApi.changeName(name);
      onSaved(next);
      // the rest of the app shares the business's link: pick up the new name
      void reload();
      toast({ title: text.saved(shownLink(next.slug)), topic: 'booking-link' });
      navigate(PATH, { replace: true, state: { renamed: true } });
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: error instanceof AuthApiError && error.code === 'conflict' ? text.taken : requestErrorMessage(error) });
      setSaving(false);
    }
  }

  const statusLine =
    status === 'available' ? (
      <p className="flex items-center gap-2 text-[13px] font-semibold text-[#147a3d]">
        <img src={checkSuccess} alt="" aria-hidden="true" className="h-4 w-4" />
        {text.available}
      </p>
    ) : bad ? (
      <p className="flex items-center gap-2 text-[13px] italic text-[#bf2626]">
        <img src={danger} alt="" aria-hidden="true" className="h-4 w-4" />
        {status === 'taken' ? text.taken : text.invalid}
      </p>
    ) : status === 'checking' ? (
      <p className="text-[13px] text-[#666666]">{text.checking}</p>
    ) : status === 'same' ? (
      <p className="text-[13px] text-[#666666]">{text.current}</p>
    ) : null;

  return (
    <form
      className="font-body flex flex-col gap-6 max-lg:flex-1"
      onSubmit={(event) => {
        event.preventDefault();
        if (status === 'available') void save();
      }}
    >
      <div className="flex flex-col gap-2.5">
        <label htmlFor={id} className="text-[13px] font-medium text-[#666666]">
          {text.label}
        </label>
        <div className={cn('flex h-[54px] items-center rounded-[18px] border-[1.5px] bg-white px-[18px] text-[16px] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-offset-2', bad ? 'border-[#bf2626] has-[:focus-visible]:ring-[#bf2626]' : 'border-[#070b19] has-[:focus-visible]:ring-[#070b19]')}>
          <span className="text-[#8a8f99]">{LINK_PREFIX}</span>
          <input
            id={id}
            autoFocus
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="done"
            maxLength={40}
            placeholder={link.slug}
            value={typed}
            disabled={saving}
            aria-invalid={bad || undefined}
            aria-describedby={`${id}-status`}
            onChange={(event) => setTyped(tidyName(event.target.value))}
            className="min-w-0 flex-1 bg-transparent pl-1 font-semibold text-[#070b19] outline-none placeholder:font-normal placeholder:text-[#c4c8d0]"
          />
        </div>
        <div id={`${id}-status`} aria-live="polite">
          {statusLine}
        </div>
      </div>

      {status === 'taken' && suggestions.length > 0 ? (
        <div className="flex flex-col gap-3">
          <p className="text-[13px] font-medium text-[#666666]">{text.suggestions}</p>
          <DarkChoices label={text.suggestions} options={suggestions} value={null} format={(value) => value} onChange={(value) => setTyped(value)} />
        </div>
      ) : status === 'available' ? (
        <div className="flex flex-col gap-3">
          <p className="text-[13px] font-medium text-[#666666]">{text.preview}</p>
          <div className={cn('flex items-center gap-3.5 rounded-[20px] p-4', inDialog ? 'bg-[#f7f9fc]' : 'bg-white')}>
            <Initial name={business.profile.name ?? business.ownerName} className="h-12 w-12 text-[18px]" />
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold text-[#070b19]">{business.profile.name ?? business.ownerName}</p>
              <p className="truncate text-[13px] text-[#00738c]">{shownLink(name)}</p>
            </div>
          </div>
        </div>
      ) : null}

      <p className="flex gap-2.5 text-[13px] italic leading-4 text-[#666666]">
        <img src={clockMuted} alt="" aria-hidden="true" className="h-4 w-4 shrink-0 opacity-60" />
        {inDialog ? text.noteShort : text.note}
      </p>

      <div className={cn('flex gap-2.5', inDialog ? 'flex-row' : 'mt-auto flex-col pt-6')}>
        {inDialog && (
          <Button variant="outline" fullWidth className={lightAction} disabled={saving} onClick={onCancel}>
            {text.cancel}
          </Button>
        )}
        <Button type="submit" variant="outline" fullWidth loading={saving} disabled={status !== 'available'} className={darkAction}>
          {text.save}
          <img src={checkCircle} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
        </Button>
      </div>
    </form>
  );
}

// M-17b.2 and 17b.3 on phones
function NameStep({ link, onSaved }: { link: BookingLink; onSaved: (link: BookingLink) => void }) {
  const navigate = useNavigate();
  const text = bookingLinkCopy.name;
  const back = () => navigate(PATH, { replace: true });
  return (
    <div className="animate-step flex min-h-[calc(100dvh-7rem)] flex-col gap-6">
      <BackButton label={text.back} onClick={back} />
      <div>
        <h1 className="font-head text-[26px] font-semibold leading-[39px] text-[#070b19]">{text.title}</h1>
        <p className="font-body mt-1.5 text-[14px] leading-[17px] text-[#666666]">{text.description}</p>
      </div>
      <NameForm link={link} inDialog={false} onSaved={onSaved} onCancel={back} />
    </div>
  );
}

function NameDialog({ link, onSaved, onClose }: { link: BookingLink; onSaved: (link: BookingLink) => void; onClose: () => void }) {
  const text = bookingLinkCopy.name;
  const titleId = useId();
  return (
    <dialog {...useDialog(true, onClose)} aria-labelledby={titleId} className="m-auto w-[480px] max-w-[calc(100%-48px)] rounded-[28px] border-0 bg-white p-7 shadow-[0_16px_40px_rgba(5,13,31,0.22)] backdrop:bg-[#0a0d1a]/40 motion-safe:animate-dialog-pop motion-safe:backdrop:animate-backdrop-in">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 id={titleId} className="font-head text-[22px] font-semibold leading-[33px] text-[#070b19]">
            {text.title}
          </h2>
          <p className="font-body mt-1 text-[13px] text-[#666666]">{text.description}</p>
        </div>
        <button type="button" aria-label={text.close} onClick={onClose} className="-mr-1 rounded-full p-1 transition hover:bg-[#f4f6fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
          <img src={close} alt="" aria-hidden="true" className="h-6 w-6" />
        </button>
      </div>
      <NameForm link={link} inDialog onSaved={onSaved} onCancel={onClose} />
    </dialog>
  );
}

type Until = 'on' | 'date' | 'pick';

/** the next Monday at least a week away, the design's suggested return */
const suggestedDay = (today: string) => {
  let day = addDays(today, 7);
  while (parseDateKey(day).getDay() !== 1) day = addDays(day, 1);
  return day;
};

// M-17b.5: a sheet on phones, a panel from the right on desktop
function PauseSheet({ busy, onPause, onClose }: { busy: boolean; onPause: (pause: BookingPause) => void; onClose: () => void }) {
  const text = bookingLinkCopy.pause;
  const desktop = useIsDesktop();
  const titleId = useId();
  const dateInput = useRef<HTMLInputElement>(null);
  const [today] = useState(() => dateKey(new Date()));
  const [suggested] = useState(() => suggestedDay(today));
  const [until, setUntil] = useState<Until>('date');
  const [picked, setPicked] = useState<string | null>(null);
  const day = until === 'on' ? null : until === 'pick' && picked ? picked : suggested;
  const dayText = day ? shortDate(day) : null;
  const [message, setMessage] = useState<string | null>(null);
  const shownMessage = message ?? text.defaultMessage(dayText ? backDay(day!) : null);
  const [booked, setBooked] = useState<number | null>(null);

  useEffect(() => {
    let current = true;
    bookingLinkApi.countBooked(day).then(
      (count) => current && setBooked(count),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [day]);

  function pick(option: Until) {
    if (option !== 'pick') return setUntil(option);
    setUntil('pick');
    try {
      dateInput.current?.showPicker();
    } catch {
      dateInput.current?.focus();
    }
  }

  const options: Until[] = ['on', 'date', 'pick'];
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
        className="font-body flex min-h-full flex-col gap-[22px] px-6 pt-3 pb-[calc(2.25rem+env(safe-area-inset-bottom))] lg:p-8"
        onSubmit={(event) => {
          event.preventDefault();
          onPause({ until: day, message: shownMessage.trim() });
        }}
      >
        <span aria-hidden="true" className="h-1 w-10 rounded-full bg-[#e2e4e9] lg:hidden" />
        <div>
          <div className="flex items-start justify-between gap-3">
            <h2 id={titleId} className="font-head text-[22px] font-semibold leading-[33px] text-[#070b19] lg:text-[24px]">
              {text.title}
            </h2>
            {desktop && (
              <button type="button" aria-label={text.close} onClick={onClose} disabled={busy} className="-mr-1 rounded-full p-1 transition hover:bg-[#f4f6fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
                <img src={close} alt="" aria-hidden="true" className="h-6 w-6" />
              </button>
            )}
          </div>
          <p className="mt-1.5 text-[14px] leading-[17px] text-[#666666]">{text.description}</p>
        </div>
        <fieldset className="relative">
          <legend className="mb-3 text-[13px] font-medium text-[#666666]">{text.until}</legend>
          <DarkChoices label={text.until} options={options} value={until} disabled={busy} format={(option) => (option === 'on' ? text.untilOn : option === 'date' ? shortDate(suggested) : picked ? shortDate(picked) : text.pick)} onChange={pick} />
          <input
            ref={dateInput}
            type="date"
            tabIndex={-1}
            aria-hidden="true"
            min={addDays(today, 1)}
            value={picked ?? ''}
            onChange={(event) => {
              if (!event.target.value) return;
              setPicked(event.target.value);
              setUntil('pick');
            }}
            className="pointer-events-none absolute right-0 bottom-0 h-px w-px opacity-0"
          />
        </fieldset>
        <label className="flex flex-col gap-3">
          <span className="text-[13px] font-medium text-[#666666]">{text.message}</span>
          <textarea value={shownMessage} maxLength={160} rows={3} disabled={busy} onChange={(event) => setMessage(event.target.value)} className="resize-none rounded-[18px] border-[1.5px] border-[#070b19] px-[18px] py-4 text-[15px] leading-[19px] text-[#070b19] outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2" />
        </label>
        {booked !== null && booked > 0 && (
          <p className="flex gap-2.5 text-[13px] italic leading-4 text-[#666666]">
            <img src={calendarMuted} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
            {text.booked(booked, day ? backDay(day) : null)}
          </p>
        )}
        <Button type="submit" variant="outline" fullWidth loading={busy} className={cn(darkAction, 'lg:mt-auto')}>
          {text.submit(day ? backDay(day) : null)}
          <img src={pauseIcon} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
        </Button>
      </form>
    </dialog>
  );
}
