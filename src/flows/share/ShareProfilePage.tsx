import type { ReactNode } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { Button } from '@/components/ui/Button';
import { ButtonIcon, type ButtonIconName } from '@/components/ui/ButtonIcon';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { shareCopy } from '@/data/shareCopy';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { usePageTitle } from '@/pages/app/usePageTitle';
import type { BusinessProfile } from '@/services/businessTypes';
import { publicProfileApi, type PublicProfile } from '@/services/publicProfileApi';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { hoursLine, jobsLabel } from './profileFacts';
import { aboutLine, GLOW, placeLine, ProfileInfo, ProfilePhoto, ProfileStats, VerifiedBadge } from './ProfileParts';
import { ShareStep } from './ShareStep';
import { useShareActions } from './useShareActions';
import arrowRight from '@/assets/icons/arrow-right.svg';
import copyIcon from '@/assets/icons/copy.svg';
import eye from '@/assets/icons/eye.svg';
import share from '@/assets/icons/share.svg';
import heroStar from '@/assets/share/hero-star.jpg';
import illustration from '@/assets/share/fill-calendar.svg';

const copy = shareCopy.page;
const PATH = '/app/booking-link';
const STEPS = [undefined, 'public', 'share'];

// M-17.7 to 17.9a: the owner's side of the booking link. owner only
export function ShareProfilePage() {
  const { business } = useAppData();
  const { step } = useParams();
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  if (!STEPS.includes(step)) return <NotFoundPage embedded />;
  return <ShareProfile step={step} />;
}

/** what the owner just saved, over the public copy of it */
function withOwnDetails(profile: PublicProfile, own: BusinessProfile): PublicProfile {
  return {
    ...profile,
    name: own.name ?? profile.name,
    trade: own.trade ?? profile.trade,
    area: own.location?.area ?? profile.area,
    logoUrl: own.logo?.kind === 'photo' ? own.logo.url : profile.logoUrl,
  };
}

function ShareProfile({ step }: { step: string | undefined }) {
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const { business } = useAppData();
  const { state, retry, showSkeleton, showContent } = useLoad<PublicProfile>(() => publicProfileApi.getMine());
  usePageTitle(copy.title);

  if (state.status !== 'ready' || !showContent) {
    return (
      <div className="flex flex-col lg:pt-2">
        <BackLink label={copy.back} onClick={() => navigate('/app/more')} />
        {state.status === 'failed' ? <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={retry} /> : showSkeleton && <ListRowsSkeleton rows={5} withPill={false} />}
      </div>
    );
  }

  const profile = withOwnDetails(state.data, business.profile);
  const sharing = step === 'share' && <ShareStep slug={profile.slug} desktop={desktop} onClose={() => navigate(PATH, { replace: true })} />;
  if (sharing && !desktop) return sharing;
  const isPublic = step === 'public';

  return (
    <SkeletonReveal className="flex flex-col lg:pt-2">
      <Hero profile={profile} />
      <Tabs isPublic={isPublic} />
      {isPublic ? <PublicTab profile={profile} /> : <ManageTab profile={profile} hours={business.profile.hours} />}
      {sharing}
    </SkeletonReveal>
  );
}

function RoundButton({ icon, label, onClick, className }: { icon: ButtonIconName; label: string; onClick: () => void; className?: string }) {
  return (
    <Button variant="outline" aria-label={label} title={label} onClick={onClick} className={cn('h-10 w-10 shrink-0 rounded-full border-0 px-0 [&_img]:h-[18px] [&_img]:w-[18px] lg:h-11 lg:w-11 lg:[&_img]:h-5 lg:[&_img]:w-5', className)}>
      <ButtonIcon name={icon} />
    </Button>
  );
}

// phones: full width from the top of the screen, in place of the app's header. desktop: a card
function Hero({ profile }: { profile: PublicProfile }) {
  const navigate = useNavigate();
  const { link, openPage } = useShareActions(profile.slug);
  const jobs = profile.jobsDone > 0 ? copy.jobs(jobsLabel(profile.jobsDone)) : null;
  const toShare = () => navigate(`${PATH}/share`);
  const toDetails = () => navigate('/app/profile');
  const glass = 'max-lg:bg-white/10 max-lg:backdrop-blur-md max-lg:[&_img]:invert max-lg:hover:[&_img]:invert-0';
  return (
    <header
      className="relative isolate -mx-4 -mt-4 flex flex-col overflow-hidden bg-[#070b19] px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[38px] text-white lg:mx-0 lg:mt-0 lg:min-h-[168px] lg:flex-row lg:items-center lg:gap-5 lg:rounded-[24px] lg:p-8"
      style={{ backgroundImage: GLOW }}
    >
      <img src={heroStar} alt="" aria-hidden="true" className="absolute -top-[7px] left-1/2 -z-10 h-[327px] w-[581px] max-w-none -translate-x-1/2 object-cover opacity-10 lg:hidden" />
      <div className="flex items-center justify-between gap-2 lg:hidden">
        <RoundButton icon="arrow-left" label={copy.back} onClick={() => navigate('/app/more')} />
        <div className="flex items-center gap-2">
          <Button variant="outline" className="h-[38px] rounded-full border-0 text-[14px]" onClick={toShare}>
            <ButtonIcon name="share" />
            {copy.share}
          </Button>
          <RoundButton icon="edit" label={copy.edit} onClick={toDetails} className={glass} />
          <RoundButton icon="eye" label={copy.open} onClick={openPage} className={glass} />
        </div>
      </div>

      <div className="relative mt-6 w-fit shrink-0 lg:mt-0">
        <ProfilePhoto profile={profile} className="h-[88px] w-[88px] border-[3px] text-[30px] lg:h-[104px] lg:w-[104px] lg:border-4 lg:text-[34px]" />
        <RoundButton icon="edit" label={copy.editPhoto} onClick={() => navigate('/app/profile/logo')} className="absolute -right-2.5 bottom-0 h-7 w-7 border border-[#dce2eb] lg:hidden [&_img]:h-[13px] [&_img]:w-[13px]" />
      </div>

      <div className="mt-3.5 min-w-0 flex-1 lg:mt-0">
        <div className="flex items-center gap-2">
          <h1 className="font-head min-w-0 text-[24px] font-semibold leading-[1.5] break-words lg:text-[30px]">{profile.name}</h1>
          {profile.verified && <VerifiedBadge tone="yellow" className="h-[22px] w-[22px] lg:h-6 lg:w-6" />}
        </div>
        <p className="font-body mt-0.5 text-[13px] leading-4 break-words text-white/70 lg:hidden">{[link, jobs].filter(Boolean).join(' · ')}</p>
        <p className="font-body mt-1.5 hidden text-[15px] leading-[18px] text-white/75 lg:block">{[placeLine(profile), jobs].filter(Boolean).join(' · ')}</p>
        <p className="font-body mt-1.5 hidden text-[14px] font-medium leading-[17px] text-white/90 lg:block">{link}</p>
      </div>

      <div className="hidden items-center gap-2.5 lg:flex">
        <Button variant="outline" className="border-0 lg:h-[42px]" onClick={toShare}>
          <ButtonIcon name="share" />
          {copy.shareProfile}
        </Button>
        <RoundButton icon="edit" label={copy.edit} onClick={toDetails} />
        <RoundButton icon="eye" label={copy.open} onClick={openPage} />
      </div>
    </header>
  );
}

function Tabs({ isPublic }: { isPublic: boolean }) {
  return (
    <nav aria-label={copy.tabs} className="relative -mt-[22px] flex h-12 gap-1 rounded-full bg-white p-1.5 lg:mt-[18px] lg:h-[47px] lg:self-start lg:border lg:border-[#dce2eb] lg:p-1">
      <GooeyPill activeKey={isPublic ? 'public' : 'manage'} fill="bg-black lg:bg-white" className="drop-shadow-[0_2px_3px_rgba(5,13,31,0.16)]" />
      <Tab to={PATH} active={!isPublic}>
        {copy.manage}
      </Tab>
      <Tab to={`${PATH}/public`} active={isPublic}>
        {copy.public}
      </Tab>
    </nav>
  );
}

function Tab({ to, active, children }: { to: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      to={to}
      replace
      aria-current={active ? 'page' : undefined}
      data-goo-active={active}
      className={cn(
        'group font-body flex flex-1 items-center justify-center rounded-full text-[15px] whitespace-nowrap lg:flex-none transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 lg:px-6 lg:text-[14px]',
        active
          ? 'border border-transparent font-semibold text-white lg:text-[#070b19]'
          : 'border border-[#a7a7a7]/40 font-medium text-[#4c5b73] hover:text-[#070b19] lg:border-transparent',
      )}
    >
      <span className={gooeyLabel}>{children}</span>
    </Link>
  );
}

// M-17.7
function ManageTab({ profile, hours }: { profile: PublicProfile; hours: BusinessProfile['hours'] }) {
  const navigate = useNavigate();
  const { link, downloadQr, openPage } = useShareActions(profile.slug);
  const toShare = () => navigate(`${PATH}/share`);
  const { rows, highlight } = shareCopy;
  return (
    <div className="animate-step flex flex-col">
      <section
        className="mt-[18px] flex items-center gap-3 rounded-[18px] border border-[#007782]/12 bg-[#f0fdff] px-4 py-[15px] lg:gap-4 lg:rounded-[20px] lg:px-6 lg:py-5"
        style={{ backgroundImage: GLOW }}
      >
        <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#dce2eb] bg-white lg:flex">
          <img src={share} alt="" aria-hidden="true" className="h-[22px] w-[22px]" />
        </span>
        <div className="font-body min-w-0 flex-1 text-[#070b19]">
          <h2 className="text-[15px] font-semibold leading-[18px] lg:text-[17px] lg:leading-[21px]">{highlight.title}</h2>
          <p className="mt-0.5 text-[12px] leading-[15px] text-[#4c5b73] lg:text-[14px] lg:leading-[17px]">
            <span className="lg:hidden">{highlight.bodyPhone}</span>
            <span className="hidden lg:inline">{highlight.body}</span>
          </p>
        </div>
        <img src={illustration} alt="" aria-hidden="true" className="hidden h-[72px] w-24 rounded-[16px] border border-[#dce2eb] bg-white object-contain lg:block" />
        <Button variant="outline" aria-label={copy.shareProfile} className={cn(darkButtonClass, 'h-[45px] w-[65px] shrink-0 border-0 bg-[linear-gradient(115deg,#070b19,#007782)] px-0 lg:hidden')} onClick={toShare}>
          <ButtonIcon name="share" />
        </Button>
        <Button variant="outline" className={cn(darkButtonClass, 'hidden shrink-0 lg:inline-flex lg:h-[42px]')} onClick={toShare}>
          <ButtonIcon name="share" />
          {copy.share}
        </Button>
      </section>

      <ul className="mt-3.5 lg:mt-[18px] lg:grid lg:grid-cols-2 lg:gap-3">
        <Row icon="edit" title={rows.details.title} body={rows.details.body} phoneBody onClick={() => navigate('/app/profile')} />
        <Row icon="check" title={rows.services.title} body={rows.services.body(profile.services.length)} onClick={() => navigate('/app/services')} />
        <Row icon="clock" title={rows.hours.title} body={hours ? hoursLine(hours) : rows.hours.none} onClick={() => navigate('/app/profile/hours')} />
        <Row icon="qr-code" title={rows.link.title} body={link} lastInGroup onClick={() => navigate(`${PATH}/link`)} />
        <Row icon="eye" title={rows.view.title} body={rows.view.body} onClick={openPage} />
        <Row icon="download" title={rows.qr.title} body={rows.qr.body} lastInGroup onClick={() => void downloadQr()} />
      </ul>
    </div>
  );
}

interface RowProps {
  icon: ButtonIconName;
  title: string;
  body: string;
  /** phones leave the second line out of most rows */
  phoneBody?: boolean;
  lastInGroup?: boolean;
  onClick: () => void;
}

function Row({ icon, title, body, phoneBody = false, lastInGroup = false, onClick }: RowProps) {
  return (
    <li className={cn('max-lg:border-b max-lg:border-[#dce2eb]', lastInGroup && 'max-lg:mb-3.5 max-lg:border-b-0')}>
      <button
        type="button"
        onClick={onClick}
        className="font-body flex min-h-[53px] w-full items-center gap-3 px-3.5 py-3 text-left text-[#070b19] transition-colors hover:bg-[#fdffe3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#070b19] max-lg:rounded-[12px] lg:h-full lg:min-h-[82px] lg:gap-3.5 lg:rounded-[18px] lg:border lg:border-[#dce2eb] lg:bg-white lg:px-[18px]"
      >
        <span className="flex shrink-0 items-center justify-center lg:h-11 lg:w-11">
          <ButtonIcon name={icon} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium leading-[18px] lg:font-semibold">{title}</span>
          <span className={cn('mt-0.5 block truncate text-[12px] leading-[15px] text-[#4c5b73] lg:text-[13px] lg:leading-4', !phoneBody && 'max-lg:hidden')}>{body}</span>
        </span>
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#dce2eb] bg-white lg:h-8 lg:w-8">
          <img src={arrowRight} alt="" aria-hidden="true" className="h-3.5 w-3.5" />
        </span>
      </button>
    </li>
  );
}

// M-17.8
function PublicTab({ profile }: { profile: PublicProfile }) {
  const navigate = useNavigate();
  const { link, copyLink, openPage } = useShareActions(profile.slug);
  const toShare = () => navigate(`${PATH}/share`);
  return (
    <div className="animate-step mt-[18px] grid items-start gap-3.5 lg:gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section className="flex flex-col gap-3.5 lg:rounded-[20px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-6">
        <p className="font-body flex items-center gap-2.5 rounded-[12px] bg-[#edf1f6] px-3.5 py-2.5 text-[12px] font-medium leading-4 text-[#070b19] lg:text-[13px]">
          <img src={eye} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
          {shareCopy.preview.notice}
        </p>
        <div className="flex flex-col gap-3.5 max-lg:rounded-[20px] max-lg:border max-lg:border-[#dce2eb] max-lg:bg-white max-lg:p-[18px]">
          <ProfileStats profile={profile} divided />
          <hr className="border-[#dce2eb]" />
          <p className="font-body text-[12px] leading-[15px] text-[#4c5b73] italic lg:text-[15px] lg:leading-[18px] lg:not-italic">{aboutLine(profile)}</p>
          <ProfileInfo profile={profile} />
        </div>
      </section>

      <section className="flex flex-col gap-3.5 lg:rounded-[20px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-6">
        <h2 className="font-body hidden text-[15px] font-semibold leading-[18px] text-[#070b19] lg:block">{shareCopy.preview.yourLink}</h2>
        <button
          type="button"
          onClick={() => void copyLink()}
          aria-label={`${shareCopy.share.copyLink}: ${link}`}
          className="font-body hidden min-h-[42px] items-center gap-2.5 rounded-[12px] border border-[#dce2eb] px-3.5 text-left transition-colors hover:bg-[#fdffe3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] lg:flex"
        >
          <span className="min-w-0 flex-1 truncate text-[13px] font-medium leading-4 text-[#070b19]">{link}</span>
          <img src={copyIcon} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
        </button>
        <Button fullWidth className="lg:hidden" onClick={toShare}>
          <ButtonIcon name="share" />
          {copy.shareProfile}
        </Button>
        <Button variant="outline" fullWidth className={cn(darkButtonClass, 'hidden lg:inline-flex lg:h-[42px]')} onClick={toShare}>
          <ButtonIcon name="share" />
          {copy.shareProfile}
        </Button>
        <Button variant="outline" fullWidth className="lg:h-[42px]" onClick={openPage}>
          <ButtonIcon name="eye" />
          {copy.open}
        </Button>
      </section>
    </div>
  );
}
