import { useCallback, useId, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/Button';
import { PopMenu } from '@/components/ui/PopMenu';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useDialog } from '@/components/ui/useDialog';
import { googleCopy } from '@/data/googleCopy';
import { dateKey } from '@/lib/availability';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { usePageTitle } from '@/pages/app/usePageTitle';
import { signInMethodsApi, type LinkKind, type LinkedMethod, type SignInMethods } from '@/services/signInMethodsApi';
import { CheckDialog, changeErrorMessage, type Change } from './CheckDialog';
import { BackButton } from '../commission/PersonRatePage';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { lightAction } from '../services/LifecycleDialogs';
import appleLogo from '@/assets/brands/apple.svg';
import googleLogo from '@/assets/brands/google-g.svg';
import addCircle from '@/assets/icons/solar-add-circle.svg';
import dots from '@/assets/icons/solar-menu-dots.svg';
import linkDanger from '@/assets/icons/solar-link-danger.svg';
import link from '@/assets/icons/solar-link.svg';
import lock from '@/assets/icons/solar-lock.svg';
import user from '@/assets/icons/solar-user.svg';
import phoneIcon from '@/assets/icons/solar-smartphone.svg';

const copy = googleCopy.methods;
const NAMES: Record<LinkKind, string> = { apple: googleCopy.apple, google: googleCopy.google };
const LOGOS: Record<LinkKind, string> = { apple: appleLogo, google: googleLogo };
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

/** "+234 801 234 5678" */
const spaced = (e164: string) => e164.replace(/^\+234(\d{3})(\d{3})(\d{4})$/, '+234 $1 $2 $3');

/** "Linked 12 Dec · last used today", or just "Linked" when the backend has no dates */
function linkedLine(method: LinkedMethod): string {
  return method.linkedAt ? copy.linked(dayMonth.format(new Date(method.linkedAt)), lastUsed(method.lastUsedAt)) : copy.linkedNoDate(method.account);
}

function lastUsed(iso: string | null): string | null {
  if (!iso) return null;
  const key = dateKey(new Date(iso));
  return key === dateKey(new Date()) ? 'today' : dayMonth.format(new Date(iso));
}

// M-58.5 and 58.6: the phone number and the shortcuts linked to it. each change asks for a phone
// code first (CheckDialog)
export function SignInMethodsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const desktop = useIsDesktop();
  const { state, retry, showSkeleton, showContent } = useLoad<SignInMethods>(() => signInMethodsApi.getMethods());
  const [methods, setMethods] = useState<SignInMethods | null>(null);
  const [busy, setBusy] = useState<LinkKind | null>(null);
  const [unlinking, setUnlinking] = useState<LinkKind | null>(null);
  const [changing, setChanging] = useState<Change | null>(null);
  usePageTitle(copy.title);
  const current = methods ?? (state.status === 'ready' ? state.data : null);

  /** sends the code, then the code box takes over */
  async function start(kind: LinkKind, change: 'link' | 'unlink') {
    setBusy(kind);
    try {
      const check = await signInMethodsApi.startCheck(kind, change);
      setUnlinking(null);
      setChanging({ kind, change, check });
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: changeErrorMessage(error) });
    }
    setBusy(null);
  }

  function done(next: SignInMethods) {
    if (!changing) return;
    setMethods(next);
    toast({ title: changing.change === 'link' ? copy.linkedToast(NAMES[changing.kind]) : copy.unlinkedToast(NAMES[changing.kind]) });
    setChanging(null);
  }

  const back = !desktop && <BackButton label={copy.back} onClick={() => navigate('/security')} />;
  const heading = (
    <div>
      <h1 className="font-head text-[28px] font-semibold leading-9 text-[#070b19] lg:text-[32px] lg:leading-[48px]">{copy.title}</h1>
      <p className="mt-1 text-[14px] text-[#666666] lg:text-[15px]">{copy.description}</p>
    </div>
  );

  if (!current || !showContent) {
    return (
      <div className="font-body flex flex-col gap-5 lg:pt-2">
        {back}
        {heading}
        {state.status === 'failed' ? <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={retry} /> : showSkeleton && <ListRowsSkeleton rows={3} withIcon withPill={false} />}
      </div>
    );
  }

  const other = (kind: LinkKind) => {
    const rest = kind === 'apple' ? 'google' : 'apple';
    return signInMethodsApi.kinds.includes(rest) && current[rest] ? NAMES[rest] : null;
  };

  return (
    <SkeletonReveal className="font-body flex flex-col gap-5 lg:gap-6 lg:pt-2">
      {back}
      {heading}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div>
          <ul className="rounded-[24px] bg-white p-2">
            <li className="flex items-center gap-3.5 rounded-[18px] p-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-[#f6ff99]">
                <img src={phoneIcon} alt="" aria-hidden="true" className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-[#070b19]">{copy.phone}</span>
                <span className="block text-[13px] text-[#666666]">{spaced(current.phone)}</span>
              </span>
              <span className="rounded-full bg-[#070b19] px-2.5 py-1 text-[11px] font-semibold text-white">{copy.main}</span>
            </li>
            {signInMethodsApi.kinds.map((kind) => (
              <MethodRow key={kind} kind={kind} method={current[kind]} busy={busy === kind && !unlinking} desktop={desktop} onLink={() => void start(kind, 'link')} onUnlink={() => setUnlinking(kind)} />
            ))}
          </ul>
          <p className="mt-3 flex gap-2 text-[13px] leading-4 text-[#666666] lg:text-[12px]">
            <img src={user} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
            {copy.recovery}
          </p>
        </div>
        {desktop && (
          <div className="rounded-[24px] bg-white p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#f4f6fa]">
              <img src={lock} alt="" aria-hidden="true" className="h-5 w-5" />
            </span>
            <h2 className="font-head mt-4 text-[17px] font-semibold text-[#070b19]">{copy.whyTitle}</h2>
            <p className="mt-2 text-[13px] leading-[18px] text-[#666666]">{copy.whyBody}</p>
          </div>
        )}
      </div>
      {unlinking && <UnlinkDialog name={NAMES[unlinking]} other={other(unlinking)} busy={busy === unlinking} onUnlink={() => void start(unlinking, 'unlink')} onClose={() => setUnlinking(null)} />}
      {changing && <CheckDialog change={changing} name={NAMES[changing.kind]} logo={LOGOS[changing.kind]} phone={spaced(current.phone)} onDone={done} onClose={() => setChanging(null)} />}
    </SkeletonReveal>
  );
}

function MethodRow({ kind, method, busy, desktop, onLink, onUnlink }: { kind: LinkKind; method: LinkedMethod | null; busy: boolean; desktop: boolean; onLink: () => void; onUnlink: () => void }) {
  const [menu, setMenu] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  const name = NAMES[kind];
  return (
    <li className="flex items-center gap-3.5 rounded-[18px] p-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-white shadow-[0_0_0_1px_#eef0f3]">
        <img src={LOGOS[kind]} alt="" aria-hidden="true" className={kind === 'apple' ? 'h-5 w-5' : 'h-6 w-6'} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-[#070b19]">{name}</span>
        <span className="block truncate text-[13px] text-[#666666]">{method ? linkedLine(method) : copy.notLinked}</span>
      </span>
      {method ? (
        <div className="relative shrink-0">
          <button type="button" aria-label={copy.options(name)} aria-haspopup="menu" aria-expanded={menu} disabled={busy} onClick={() => setMenu((was) => !was)} className="flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-[#eef0f3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
            <img src={dots} alt="" aria-hidden="true" className="h-5 w-5" />
          </button>
          {menu && (
            <PopMenu
              label={copy.options(name)}
              items={[{ key: 'unlink', icon: linkDanger, label: copy.unlink(name), danger: true }]}
              onClose={closeMenu}
              onPick={() => {
                setMenu(false);
                onUnlink();
              }}
            />
          )}
        </div>
      ) : (
        <Button variant="outline" loading={busy} onClick={onLink} className="h-9 shrink-0 gap-1.5 rounded-full border-0 bg-[#eeff00] px-3.5 text-[13px] lg:h-9 lg:text-[13px]">
          <img src={addCircle} alt="" aria-hidden="true" className="h-4 w-4" />
          {desktop ? copy.linkLong(name) : copy.link}
        </Button>
      )}
    </li>
  );
}

// M-58.6: a centred card on phones too
function UnlinkDialog({ name, other, busy, onUnlink, onClose }: { name: string; other: string | null; busy: boolean; onUnlink: () => void; onClose: () => void }) {
  const titleId = useId();
  const c = googleCopy.unlink;
  return (
    <dialog {...useDialog(true, () => !busy && onClose())} aria-labelledby={titleId} className="m-auto w-[calc(100%-2.5rem)] max-w-[400px] rounded-[28px] border-0 bg-white p-0 shadow-[0_16px_40px_rgba(5,13,31,0.22)] backdrop:bg-[#0a0d1a]/40 motion-safe:animate-dialog-pop motion-safe:backdrop:animate-backdrop-in">
      <div className="font-body flex flex-col items-center px-6 pt-8 pb-6 text-center">
        <img src={link} alt="" aria-hidden="true" className="h-7 w-7" />
        <h2 id={titleId} className="font-head mt-5 text-[22px] font-semibold text-[#070b19]">
          {c.title(name)}
        </h2>
        <p className="mt-2.5 text-[14px] leading-[18px] text-[#666666]">{c.body(other)}</p>
        <div className="mt-6 flex w-full gap-3">
          <Button variant="outline" fullWidth disabled={busy} onClick={onClose} className={lightAction}>
            {c.keep}
          </Button>
          <Button variant="outline" fullWidth loading={busy} onClick={onUnlink} className={cn(lightAction, 'border-[#bf2626] bg-[#bf2626] text-white hover:text-[#070b19]')}>
            {c.unlink}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
