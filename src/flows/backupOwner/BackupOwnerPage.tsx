import { useCallback, useId, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { Button } from '@/components/ui/Button';
import { PopMenu } from '@/components/ui/PopMenu';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { useDialog } from '@/components/ui/useDialog';
import { backupOwnerCopy } from '@/data/backupOwnerCopy';
import { cn } from '@/lib/cn';
import { checkNigerianPhone } from '@/lib/phone';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { usePageTitle } from '@/pages/app/usePageTitle';
import { backupOwnerApi, type BackupCandidate, type BackupChoice, type BackupOwner } from '@/services/backupOwnerApi';
import { Rings } from '../activity/ActivityParts';
import { BackButton } from '../commission/PersonRatePage';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { darkAction, lightAction } from '../services/LifecycleDialogs';
import keysArt from '@/assets/illustrations/keys.svg';
import addCircle from '@/assets/icons/solar-add-circle.svg';
import arrow from '@/assets/icons/solar-arrow-right.svg';
import close from '@/assets/icons/solar-close-circle.svg';
import dots from '@/assets/icons/solar-menu-dots.svg';
import info from '@/assets/icons/solar-info-muted.svg';
import pen from '@/assets/icons/solar-pen.svg';
import shield from '@/assets/icons/solar-shield-check.svg';
import trash from '@/assets/icons/solar-trash-danger.svg';
import user from '@/assets/icons/solar-user.svg';

const copy = backupOwnerCopy;
const PATH = '/app/backup-owner';
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

/** "2 years", "5 months"; nothing under a month */
export function timeWith(joinedAt: string, now = new Date()): string | null {
  const joined = new Date(joinedAt);
  const months = (now.getFullYear() - joined.getFullYear()) * 12 + now.getMonth() - joined.getMonth() - (now.getDate() < joined.getDate() ? 1 : 0);
  if (months < 1) return null;
  if (months < 12) return `${months} ${months === 1 ? 'month' : 'months'}`;
  const years = Math.floor(months / 12);
  return `${years} ${years === 1 ? 'year' : 'years'}`;
}

// X-04.1 to 04.3: the owner's backup owner. owner only
export function BackupOwnerPage() {
  const { business } = useAppData();
  const { step } = useParams();
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  if (step !== undefined && step !== 'pick') return <NotFoundPage embedded />;
  return <OwnerBackup picking={step === 'pick'} />;
}

function OwnerBackup({ picking }: { picking: boolean }) {
  const navigate = useNavigate();
  const toast = useToast();
  const desktop = useIsDesktop();
  const { state, retry, showSkeleton, showContent } = useLoad<BackupOwner | null>(() => backupOwnerApi.getBackupOwner());
  const [chosen, setChosen] = useState<BackupOwner | null | undefined>(undefined);
  const [menu, setMenu] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  usePageTitle(copy.title);
  const backup = chosen !== undefined ? chosen : state.status === 'ready' ? state.data : undefined;

  function picked(next: BackupOwner) {
    setChosen(next);
    navigate(PATH, { replace: true });
    toast({ title: next.status === 'accepted' ? copy.set.acceptedToast(next.name) : copy.set.invitedToast });
  }

  async function remove() {
    try {
      await backupOwnerApi.removeBackupOwner();
      setChosen(null);
      toast({ title: copy.set.removed });
    } catch (error) {
      toast({ tone: 'error', title: copy.set.failed, description: requestErrorMessage(error) });
    }
  }

  if (picking && !desktop && backup !== undefined) return <PickPage onPicked={picked} />;

  const back = !desktop && <BackButton label={copy.back} onClick={() => navigate('/app/more')} />;

  if (state.status === 'failed') {
    return (
      <div className="flex flex-col gap-5 lg:pt-2">
        {back}
        <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={retry} />
      </div>
    );
  }
  if (backup === undefined || !showContent) {
    return (
      <div className="flex flex-col gap-5 lg:pt-2">
        {back}
        {showSkeleton && <ListRowsSkeleton rows={3} withPill={false} />}
      </div>
    );
  }

  if (!backup) {
    return (
      <SkeletonReveal className="font-body flex min-h-[calc(100dvh-14rem)] flex-col gap-6 lg:min-h-0 lg:pt-2">
        {back}
        {desktop ? (
          <div>
            <h1 className="font-head text-[32px] font-semibold leading-[48px] text-[#070b19]">{copy.title}</h1>
            <p className="mt-1 text-[15px] text-[#666666]">{copy.intro.description}</p>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center">
            <img src={keysArt} alt="" aria-hidden="true" className="h-[110px] w-auto motion-safe:animate-dialog-pop" />
            <h1 className="font-head mt-8 self-start text-left text-[26px] font-semibold leading-[34px] text-[#070b19]">{copy.intro.title}</h1>
            <p className="mt-2 self-start text-left text-[15px] leading-5 text-[#666666]">{copy.intro.body}</p>
          </div>
        )}
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="rounded-[24px] bg-white p-5 lg:p-6">
            {desktop && <p className="mb-4 text-[13px] font-medium text-[#666666]">{copy.intro.how}</p>}
            <Steps steps={copy.intro.steps} />
            {desktop && (
              <Button variant="outline" onClick={() => navigate(`${PATH}/pick`)} className={cn(darkAction, 'mt-6 gap-2.5 px-6')}>
                {copy.intro.choose}
                <img src={arrow} alt="" aria-hidden="true" className="h-5 w-5 invert" />
              </Button>
            )}
          </div>
          {desktop && (
            <div className="relative flex flex-col items-center overflow-hidden rounded-[24px] bg-[#f6ff99] px-6 py-8 text-center">
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(#070b19_1px,transparent_1px)] [background-size:12px_12px] opacity-[0.08]" />
              <img src={keysArt} alt="" aria-hidden="true" className="relative h-[120px] w-auto" />
              <p className="font-head relative mt-5 text-[15px] font-semibold text-[#070b19]">{copy.intro.art}</p>
            </div>
          )}
        </div>
        {!desktop && (
          <Button variant="outline" fullWidth onClick={() => navigate(`${PATH}/pick`)} className={cn(darkAction, 'mt-auto gap-2.5')}>
            {copy.intro.choose}
            <img src={arrow} alt="" aria-hidden="true" className="h-5 w-5 invert" />
          </Button>
        )}
        {picking && desktop && <PickDialog onPicked={picked} onClose={() => navigate(PATH, { replace: true })} />}
      </SkeletonReveal>
    );
  }

  const day = backup.acceptedAt ? dayMonth.format(new Date(backup.acceptedAt)) : null;
  return (
    <SkeletonReveal className="font-body flex flex-col gap-6 lg:pt-2">
      {back}
      <h1 className="font-head text-[30px] font-semibold leading-10 text-[#070b19] lg:text-[32px] lg:leading-[48px]">{copy.title}</h1>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="relative rounded-[24px] bg-[#070b19] p-5 text-white lg:p-7">
          {/* only the rings are clipped to the card, so the options menu can hang below it */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[24px]">
            <Rings className="-top-24 -right-16 h-[260px] w-[260px]" />
          </div>
          <div className="relative flex items-center gap-4">
            <span aria-hidden="true" className="font-head flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#eeff00] text-[20px] font-semibold text-[#070b19] lg:h-14 lg:w-14">
              {backup.name.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-head truncate text-[20px] font-semibold">{backup.name}</p>
              <p className="text-[13px] text-white/70">{day ? (desktop ? copy.set.acceptedLong(day) : copy.set.accepted(day)) : copy.set.invited}</p>
            </div>
            <div className="relative shrink-0">
              <button type="button" aria-label={copy.set.options(backup.name)} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((was) => !was)} className="flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                <img src={dots} alt="" aria-hidden="true" className="h-5 w-5 invert" />
              </button>
              {menu && (
                <PopMenu
                  label={copy.set.options(backup.name)}
                  items={[
                    { key: 'change', icon: pen, label: copy.set.change },
                    ...(backupOwnerApi.support.remove ? [{ key: 'remove', icon: trash, label: copy.set.remove, danger: true, divider: true }] : []),
                  ]}
                  onClose={closeMenu}
                  onPick={(key) => {
                    setMenu(false);
                    if (key === 'change') navigate(`${PATH}/pick`);
                    else void remove();
                  }}
                />
              )}
            </div>
          </div>
          <p className="relative mt-5 inline-flex items-center gap-2 rounded-full bg-white/10 py-1.5 pr-4 pl-2.5 text-[12px] font-semibold">
            <img src={shield} alt="" aria-hidden="true" className="h-3.5 w-3.5 invert" />
            {desktop ? copy.set.pillLong : copy.set.pill}
          </p>
        </div>
        <div>
          <h2 className="mb-2.5 text-[13px] font-medium text-[#666666]">{copy.set.ifAsks(backup.name)}</h2>
          <dl className="rounded-[24px] bg-white px-5">
            {copy.set.rows.map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-4 border-b border-[#eef0f3] py-4 text-[14px] last:border-b-0 lg:text-[13px]">
                <dt className="text-[#666666]">{row.label}</dt>
                <dd className="font-semibold text-[#070b19]">{row.value}</dd>
              </div>
            ))}
          </dl>
          {desktop && (
            <p className="mt-3 flex gap-2 text-[12px] text-[#666666]">
              <img src={info} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
              {copy.set.note}
            </p>
          )}
        </div>
      </div>
      {picking && desktop && <PickDialog onPicked={picked} onClose={() => navigate(PATH, { replace: true })} />}
    </SkeletonReveal>
  );
}

/** numbered, joined by a line */
export function Steps({ steps, className }: { steps: readonly { title: string; body: string }[]; className?: string }) {
  return (
    <ol className={cn('flex flex-col', className)}>
      {steps.map((step, index) => (
        <li key={step.title} className="relative flex gap-3.5 pb-5 last:pb-0">
          {index < steps.length - 1 && <span aria-hidden="true" className="absolute top-7 bottom-1 left-[13px] w-px bg-[#e2e4e9]" />}
          <span aria-hidden="true" className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#e2e4e9] bg-white text-[12px] font-semibold text-[#666666]">
            {index + 1}
          </span>
          <div className="pt-0.5">
            <p className="text-[15px] font-semibold leading-[19px] text-[#070b19] lg:text-[14px]">{step.title}</p>
            <p className="mt-0.5 text-[13px] leading-4 text-[#666666] lg:text-[12px]">{step.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** the people to choose from, and the phone number for someone else */
function usePick(onPicked: (owner: BackupOwner) => void) {
  const toast = useToast();
  const candidates = useLoad<BackupCandidate[]>(() => backupOwnerApi.listCandidates());
  const [selected, setSelected] = useState<string | null>(null);
  const [phone, setPhone] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const list = candidates.state.status === 'ready' ? candidates.state.data : null;
  const byPhone = backupOwnerApi.support.byPhone;
  const current = selected ?? list?.[0]?.memberId ?? (byPhone ? 'other' : null);
  const phoneCheck = checkNigerianPhone(phone);
  const name = current === 'other' ? null : (list?.find((item) => item.memberId === current)?.name ?? null);

  async function submit() {
    setTouched(true);
    if (current === null || (current === 'other' && !phoneCheck.ok)) return;
    const choice: BackupChoice = current === 'other' && phoneCheck.ok ? { phone: phoneCheck.e164 } : { memberId: current };
    setBusy(true);
    try {
      onPicked(await backupOwnerApi.chooseBackupOwner(choice));
    } catch (error) {
      toast({ tone: 'error', title: copy.pick.failed, description: requestErrorMessage(error) });
      setBusy(false);
    }
  }

  const body = (
    <>
      {candidates.state.status === 'failed' ? (
        <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={candidates.retry} />
      ) : !list ? (
        candidates.showSkeleton && <ListRowsSkeleton rows={3} withIcon withPill={false} />
      ) : (list.length > 0 || byPhone) && (
        <fieldset className="overflow-hidden rounded-[24px] bg-white shadow-[0_0_0_1px_#eef0f3]">
          <legend className="sr-only">{copy.pick.title}</legend>
          {[...list.map((item) => ({ key: item.memberId, title: item.name, body: [item.title, timeWith(item.joinedAt) && copy.pick.with(timeWith(item.joinedAt) ?? '')].filter(Boolean).join(' · '), initial: item.name.charAt(0).toUpperCase() })), ...(byPhone ? [{ key: 'other', title: copy.pick.someoneElse, body: copy.pick.addPhone, initial: null }] : [])].map((option) => {
            const on = option.key === current;
            return (
              <label key={option.key} className={cn('flex cursor-pointer items-center gap-3.5 px-4 py-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#070b19] has-[:focus-visible]:ring-inset', on ? 'bg-[#f6ff99]' : 'hover:bg-[#f9fafb]')}>
                <span aria-hidden="true" className={cn('font-head flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[16px] font-semibold text-[#070b19]', on && option.initial ? 'bg-[#eeff00]' : 'bg-transparent')}>
                  {option.initial ?? <img src={addCircle} alt="" className="h-5 w-5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-[#070b19]">{option.title}</span>
                  {option.body && <span className="block text-[13px] text-[#666666]">{option.body}</span>}
                </span>
                <input type="radio" name="backup" value={option.key} checked={on} disabled={busy} onChange={() => setSelected(option.key)} className="peer sr-only" />
                <span aria-hidden="true" className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#d0d5dd] bg-white transition-colors peer-checked:border-[#070b19] peer-checked:bg-[#070b19] peer-checked:[&>span]:scale-100">
                  <span className="h-2 w-2 scale-0 rounded-full bg-[#eeff00] transition-transform" />
                </span>
              </label>
            );
          })}
        </fieldset>
      )}
      {current === 'other' && list && (
        <TextField
          label={copy.pick.phoneLabel}
          type="tel"
          inputMode="tel"
          autoComplete="off"
          placeholder="0803 111 2233"
          value={phone}
          disabled={busy}
          onChange={(event) => setPhone(event.target.value)}
          onBlur={() => setTouched(true)}
          hasError={touched && !phoneCheck.ok}
          helperText={touched && !phoneCheck.ok ? copy.pick.phoneError : copy.pick.phoneHelp}
        />
      )}
      <p className="flex gap-2 text-[13px] leading-4 text-[#666666] lg:text-[12px]">
        <img src={user} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
        {copy.pick.note}
      </p>
    </>
  );

  return { body, busy, ready: Boolean(list) && current !== null, submit, label: copy.pick.ask(name) };
}

// X-04.2 on phones
function PickPage({ onPicked }: { onPicked: (owner: BackupOwner) => void }) {
  const navigate = useNavigate();
  const pick = usePick(onPicked);
  return (
    <form
      className="font-body flex min-h-[calc(100dvh-7rem)] flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        void pick.submit();
      }}
    >
      <BackButton label={copy.pick.back} onClick={() => navigate(PATH)} />
      <div>
        <h1 className="font-head text-[26px] font-semibold leading-[34px] text-[#070b19]">{copy.pick.title}</h1>
        <p className="mt-1.5 text-[14px] text-[#666666]">{copy.pick.body}</p>
      </div>
      {pick.body}
      <Button type="submit" variant="outline" fullWidth loading={pick.busy} disabled={!pick.ready} className={cn(darkAction, 'mt-auto gap-2.5')}>
        {pick.label}
        <img src={arrow} alt="" aria-hidden="true" className="h-5 w-5 invert" />
      </Button>
    </form>
  );
}

// X-04.2 on desktop
function PickDialog({ onPicked, onClose }: { onPicked: (owner: BackupOwner) => void; onClose: () => void }) {
  const titleId = useId();
  const pick = usePick(onPicked);
  return (
    <dialog {...useDialog(true, () => !pick.busy && onClose())} aria-labelledby={titleId} className="m-auto w-[440px] rounded-[28px] border-0 bg-white p-0 shadow-[0_16px_40px_rgba(5,13,31,0.22)] backdrop:bg-[#0a0d1a]/40 motion-safe:animate-dialog-pop motion-safe:backdrop:animate-backdrop-in">
      <form
        className="font-body flex flex-col gap-5 p-6"
        onSubmit={(event) => {
          event.preventDefault();
          void pick.submit();
        }}
      >
        <div className="flex items-center justify-between">
          <h2 id={titleId} className="font-head text-[22px] font-semibold text-[#070b19]">
            {copy.pick.title}
          </h2>
          <button type="button" aria-label={copy.pick.close} onClick={onClose} className="rounded-full p-1 transition hover:bg-[#f4f6fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
            <img src={close} alt="" aria-hidden="true" className="h-6 w-6" />
          </button>
        </div>
        {pick.body}
        <div className="flex gap-3">
          <Button variant="outline" fullWidth disabled={pick.busy} onClick={onClose} className={lightAction}>
            {copy.pick.cancel}
          </Button>
          <Button type="submit" variant="outline" fullWidth loading={pick.busy} disabled={!pick.ready} className={cn(darkAction, 'gap-2.5')}>
            {pick.label}
            <img src={arrow} alt="" aria-hidden="true" className="h-5 w-5 invert" />
          </Button>
        </div>
      </form>
    </dialog>
  );
}
