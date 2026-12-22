import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { SkeletonReveal } from '@/components/ui/Skeleton';
import { bookingLinkCopy } from '@/data/bookingLinkCopy';
import { publicProfileCopy as copy } from '@/data/shareCopy';
import { metaCopy } from '@/data/metaCopy';
import { cn } from '@/lib/cn';
import { usePageDescription } from '@/lib/pageMeta';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AuthApiError } from '@/services/authTypes';
import { publicProfileApi, type PublicProfile, type PublicService } from '@/services/publicProfileApi';
import { useLoad } from '../customers/useLoad';
import { backDay } from '../services/lifecycleRules';
import { formatNaira } from '../services/serviceRules';
import { darkAction, lightAction } from '../services/LifecycleDialogs';
import { whatsAppLink } from '../calendar/visitRules';
import offline from '@/assets/illustrations/offline.svg';
import chat from '@/assets/icons/solar-chat-round-dots.svg';
import clockCircle from '@/assets/icons/solar-clock-circle.svg';
import restart from '@/assets/icons/solar-restart.svg';
import { aboutLine, GLOW, placeLine, ProfileInfo, ProfilePhoto, ProfileStats, VerifiedBadge } from '../share/ProfileParts';
import { useShareActions } from '../share/useShareActions';
import { WhoStep } from './WhoStep';
import arrowRight from '@/assets/icons/arrow-right.svg';
import calendar from '@/assets/icons/calendar.svg';
import check from '@/assets/icons/check.svg';
import eye from '@/assets/icons/eye.svg';

// where a business's link opens: M-17.11, then 17.12 and M-11.5. no sign-in
export function BusinessPage() {
  const { slug = '', step } = useParams();
  // /book/:slug/:serviceId
  if (step !== undefined && step !== 'services') return <WhoStep key={step} slug={slug} serviceId={step} />;
  return <Business key={slug} slug={slug} picking={step === 'services'} />;
}

function Business({ slug, picking }: { slug: string; picking: boolean }) {
  // an unknown link isn't a failure to retry
  const { state, retry, showSkeleton, showContent } = useLoad<PublicProfile | null>(() =>
    publicProfileApi.getProfile(slug).catch((error: unknown) => {
      if (error instanceof AuthApiError && error.code === 'not-found') return null;
      throw error;
    }),
  );
  if (state.status === 'ready' && state.data === null) return <NotFoundPage />;
  // an old name forwards to the new one for 30 days (M-17b)
  if (state.status === 'ready' && state.data && state.data.slug !== slug) return <Navigate to={`/book/${state.data.slug}${picking ? '/services' : ''}`} replace />;

  return (
    <div className={cn('relative isolate flex min-h-dvh flex-col', picking ? 'bg-white lg:bg-[#f6f8fa]' : 'bg-[#f6f8fa]')}>
      <div
        aria-hidden="true"
        className={cn('absolute inset-x-0 top-0 -z-10 h-[460px] [mask-image:linear-gradient(#000_55%,transparent)] lg:h-[560px]', picking && 'max-lg:hidden')}
        style={{ backgroundImage: GLOW }}
      />
      {state.status === 'ready' && showContent && state.data ? (
        <SkeletonReveal className="flex flex-1 flex-col">{picking ? <PickService profile={state.data} /> : state.data.paused ? <PausedCard profile={state.data} /> : <ProfileCard profile={state.data} />}</SkeletonReveal>
      ) : state.status === 'failed' ? (
        <CannotLoad onRetry={retry} />
      ) : (
        showSkeleton && <Loading />
      )}
    </div>
  );
}

const said = bookingLinkCopy.customer;
const longDay = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const backOnDay = (key: string) => longDay.format(new Date(`${key}T12:00:00`)).replace(',', '');
const SLOW_MS = 4000;

// M-17b.6: the page's shape while it loads, and a note once it's slow
function Loading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => window.clearTimeout(timer);
  }, []);
  const block = 'rounded-[20px] bg-[#eceef1] motion-safe:animate-pulse';
  return (
    <main aria-busy="true" className="mx-auto flex w-full max-w-[560px] flex-col gap-[22px] px-5 pt-14 lg:pt-20">
      <div className={cn(block, 'h-[150px] rounded-[24px]')} />
      <div className="flex flex-col items-center gap-2.5">
        <div className="h-20 w-20 rounded-full bg-[#eceef1] motion-safe:animate-pulse" />
        <div className="h-5 w-[180px] rounded-[10px] bg-[#eceef1]" />
        <div className="h-3.5 w-[120px] rounded-[7px] bg-[#eceef1]" />
      </div>
      {[0, 1, 2].map((index) => (
        <div key={index} className={cn(block, 'h-[76px]')} />
      ))}
      {slow && (
        <p role="status" className="font-body flex items-center gap-2.5 text-[13px] italic text-[#666666]">
          <img src={clockCircle} alt="" aria-hidden="true" className="h-4 w-4 opacity-60" />
          {said.slow}
        </p>
      )}
    </main>
  );
}

// M-17b.7. the business's number isn't known when nothing loaded, so only Try again
function CannotLoad({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-[460px] flex-1 flex-col items-center px-5 pt-[clamp(72px,14vh,140px)] text-center max-lg:min-h-dvh lg:flex-none lg:rounded-[28px] lg:bg-white lg:p-10 lg:mt-24">
      <img src={offline} alt="" aria-hidden="true" className="h-[153px] w-[180px] lg:h-[170px] lg:w-[200px]" />
      <h1 className="font-head mt-3.5 text-[22px] font-semibold leading-[33px] text-[#070b19]">{said.failedTitle}</h1>
      <p className="font-body mt-3.5 text-[14px] leading-[17px] text-[#666666]">{said.failedBody}</p>
      <p className="font-body mt-3.5 text-[13px] italic text-[#666666]">{said.nothingBooked}</p>
      <div className="mt-auto w-full pt-8 pb-[calc(2.125rem+env(safe-area-inset-bottom))] lg:mt-6 lg:pb-0">
        <Button variant="outline" fullWidth className={darkAction} onClick={onRetry}>
          {said.retry}
          <img src={restart} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
        </Button>
      </div>
    </main>
  );
}

// M-17b.8: not taking bookings, with a way to still reach them
function PausedCard({ profile }: { profile: PublicProfile }) {
  const navigate = useNavigate();
  const paused = profile.paused!;
  const whatsApp = profile.whatsApp;
  return (
    <main className="animate-step mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-[22px] px-5 pt-14 pb-[calc(2.125rem+env(safe-area-inset-bottom))] text-center lg:pt-20">
      {/* TODO(design): no cover photos yet, so the profile photo stands in */}
      <div className="flex h-[140px] items-center justify-center rounded-[24px] border border-[#dce2eb] bg-white" style={{ backgroundImage: GLOW }}>
        <ProfilePhoto profile={profile} className="h-20 w-20 border-4 text-[28px]" />
      </div>
      <div>
        <h1 className="font-head text-[22px] font-semibold leading-[33px] text-[#070b19] lg:text-[26px]">{profile.name}</h1>
        <p className="font-body mt-1.5 text-[13px] text-[#666666]">{placeLine(profile)}</p>
      </div>
      <section className="font-body relative overflow-hidden rounded-[22px] bg-[#f6ff99] p-[18px] text-left">
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-[55%] bg-[radial-gradient(circle,rgba(7,11,25,0.12)_1.2px,transparent_1.6px)] bg-[length:12px_12px] [mask-image:linear-gradient(to_left,black,transparent)]" />
        <div className="relative flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-white">
            <img src={clockCircle} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
          </span>
          <div>
            <p className="text-[15px] font-semibold leading-[18px] text-[#070b19]">{paused.until ? said.backOn(backOnDay(paused.until)) : said.notNow}</p>
            {paused.until && <p className="mt-0.5 text-[12px] italic text-[#666666]">{said.notNow}</p>}
          </div>
        </div>
        {paused.message && <p className="relative mt-3 text-[14px] leading-[18px] text-[#070b19]">“{paused.message}”</p>}
      </section>
      <div className="mt-auto flex flex-col gap-3 lg:mt-2 lg:flex-row-reverse">
        {whatsApp && (
          <Button variant="outline" fullWidth className={darkAction} onClick={() => window.open(whatsAppLink(whatsApp), '_blank', 'noopener')}>
            {said.whatsApp}
            <img src={chat} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
          </Button>
        )}
        <Button variant="outline" fullWidth className={lightAction} onClick={() => navigate(`/book/${profile.slug}/services`)}>
          {said.services}
        </Button>
      </div>
    </main>
  );
}

const cardShadow = 'shadow-[0_8px_24px_rgba(0,26,51,0.06)]';

// M-17.11: who they're booking, then one thing to do
function ProfileCard({ profile }: { profile: PublicProfile }) {
  const navigate = useNavigate();
  const { sharePage } = useShareActions(profile.slug);
  const title = copy.documentTitle(profile.name);
  const book = () => navigate(`/book/${profile.slug}/services`);
  useEffect(() => {
    document.title = `${title} · glyfa`;
  }, [title]);
  usePageDescription(metaCopy.booking.description(profile.name));
  return (
    <>
      <main className="animate-step mx-auto flex w-full max-w-[1056px] flex-1 flex-col px-4 pt-[calc(1rem+env(safe-area-inset-top))] lg:pt-[clamp(48px,12vh,130px)]">
        <Button variant="outline" aria-label={copy.share} title={copy.share} className="h-10 w-10 self-end rounded-full border-0 px-0 lg:hidden" onClick={() => void sharePage(title)}>
          <ButtonIcon name="share" />
        </Button>
        <div className="mt-4 grid items-start gap-3 max-lg:mb-5 lg:mt-0 lg:grid-cols-[minmax(0,560fr)_minmax(0,440fr)] lg:gap-6">
          <section className={cn('flex flex-col items-center rounded-[24px] bg-white px-5 py-6 text-center lg:rounded-[28px] lg:p-10', cardShadow)}>
            <ProfilePhoto profile={profile} className="h-24 w-24 border-4 text-[32px] shadow-[0_4px_12px_rgba(0,26,51,0.12)] lg:h-32 lg:w-32 lg:border-[5px] lg:text-[42px]" />
            <div className="mt-3 flex items-center justify-center gap-1.5 lg:mt-3.5 lg:gap-2">
              <h1 className="font-head min-w-0 text-[22px] font-semibold leading-[1.5] break-words text-[#070b19] lg:text-[30px]">{profile.name}</h1>
              {profile.verified && <VerifiedBadge className="lg:h-[26px] lg:w-[26px]" />}
            </div>
            <p className="font-body mt-3 text-[14px] leading-[17px] text-[#4c5b73] lg:mt-3.5 lg:text-[16px] lg:leading-[19px]">{placeLine(profile)}</p>
            <div className="mt-3 w-full lg:mt-3.5">
              <ProfileStats profile={profile} />
            </div>
            <hr className="my-3 w-full border-[#dce2eb] lg:my-3.5" />
            <p className="font-body text-[14px] leading-[17px] text-[#4c5b73] lg:text-[16px] lg:leading-[19px]">{aboutLine(profile)}</p>
          </section>

          <div className="flex flex-col gap-4">
            <section className="rounded-[18px] bg-white px-4 py-1.5 lg:rounded-[24px] lg:px-5 lg:py-2">
              <ProfileInfo profile={profile} />
            </section>
            <section className="hidden rounded-[24px] bg-white p-6 lg:block">
              <h2 className="font-head text-[20px] font-semibold leading-[30px] text-[#070b19]">{copy.ready}</h2>
              <p className="font-body mt-3.5 text-[14px] leading-[17px] text-[#4c5b73]">{copy.readyBody}</p>
              <Button fullWidth className="mt-3.5" onClick={book}>
                <ButtonIcon name="calendar" />
                {copy.book}
              </Button>
              <button
                type="button"
                onClick={() => void sharePage(title)}
                className="font-body mx-auto mt-4 flex items-center gap-2 rounded px-1 text-[13px] font-semibold leading-4 text-[#070b19] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]"
              >
                <ButtonIcon name="share" />
                {copy.share}
              </button>
            </section>
          </div>
        </div>
        <Button fullWidth className="mt-auto lg:hidden" onClick={book}>
          <ButtonIcon name="calendar" />
          {copy.book}
        </Button>
      </main>
      <Footer>{copy.footer}</Footer>
    </>
  );
}

function Footer({ children }: { children: ReactNode }) {
  return <footer className="font-body px-4 pt-3.5 pb-[calc(1.75rem+env(safe-area-inset-bottom))] text-center text-[12px] leading-[15px] text-[#4c5b73] lg:pt-10 lg:text-[13px]">{children}</footer>;
}

// M-17.12
function PickService({ profile }: { profile: PublicProfile }) {
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const { services, slug } = profile;

  return (
    <>
      <main className="animate-step mx-auto flex w-full max-w-[1076px] flex-1 flex-col px-4 pt-[calc(1rem+env(safe-area-inset-top))] lg:pt-[clamp(40px,10vh,110px)]">
        <div className="flex items-center gap-2.5 lg:gap-3">
          <Button variant="outline" aria-label={copy.pick.back} title={copy.pick.back} className="h-10 w-10 shrink-0 rounded-full border border-[#dce2eb] px-0 lg:h-10" onClick={() => navigate(`/book/${slug}`)}>
            <ButtonIcon name="arrow-left" />
          </Button>
          <ProfilePhoto profile={profile} className="h-9 w-9 text-[13px] lg:h-11 lg:w-11 lg:text-[15px]" />
          <p className="font-body min-w-0 truncate text-[15px] font-semibold text-[#070b19] lg:text-[18px]">{profile.name}</p>
          {profile.verified && <VerifiedBadge className="-ml-1 h-4 w-4 lg:h-[18px] lg:w-[18px]" />}
        </div>

        <div className="mt-5 grid items-start gap-6 lg:mt-[26px] lg:grid-cols-[minmax(0,1fr)_340px]">
          <section>
            <AuthHeading title={copy.pick.title} description={copy.pick.bodyDesktop} mobileDescription={copy.pick.body} className="mb-2.5 lg:mb-3 lg:[&_h1]:font-semibold [&>p]:text-[14px] [&>p]:text-[#4c5b73] lg:[&>p]:text-[16px]" />
            {services.length === 0 ? (
              <p className="font-body text-[14px] text-[#4c5b73]">{copy.pick.none}</p>
            ) : (
              <ul className="grid gap-2.5 lg:grid-cols-2 lg:gap-3">
                {services.map((service, index) => (
                  // an odd one out fills its row
                  <li key={service.id} className={index === services.length - 1 && index % 2 === 0 ? 'lg:col-span-2' : undefined}>
                    <ServiceCard service={profile.paused ? { ...service, backOn: profile.paused.until ?? 'paused' } : service} onPick={() => navigate(`/book/${slug}/${service.id}`)} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          {desktop && <YourVisit />}
        </div>
      </main>
      <Footer>{copy.pick.footer}</Footer>
    </>
  );
}

function ServiceCard({ service, onPick }: { service: PublicService; onPick: () => void }) {
  // TODO(design): X-06 names it ("Back 10 Jan") but doesn't draw it here
  if (service.backOn) {
    return (
      <div className="font-body flex h-full items-center gap-3 rounded-[16px] border border-[#dce2eb] bg-[#f7f9fc] px-4 py-3.5 text-[#4c5b73] lg:rounded-[20px] lg:p-5">
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-semibold leading-[19px] break-words lg:text-[18px] lg:leading-[22px]">{service.name}</p>
          <p className="mt-1 text-[13px] leading-4 lg:mt-2 lg:text-[15px] lg:leading-[18px]">{copy.pick.line(service.minutes, formatNaira(service.price))}</p>
        </div>
        <span className="shrink-0 rounded-full bg-[#f6ff99] px-2.5 py-1 text-[12px] font-semibold leading-[15px] text-[#070b19]">{service.backOn === 'paused' ? said.notNow : copy.pick.backOn(backDay(service.backOn))}</span>
      </div>
    );
  }
  const deposit = service.depositMode === 'required' ? copy.pick.deposit(formatNaira(service.deposit)) : service.depositMode === 'optional' ? copy.pick.depositOptional : copy.pick.noDeposit;
  return (
    <button
      type="button"
      onClick={onPick}
      className="group font-body grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-[16px] border border-[#dce2eb] bg-white px-4 py-3.5 text-left text-[#070b19] transition hover:border-[#007782] hover:bg-[#fdffe6] active:scale-[0.99] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 lg:rounded-[20px] lg:p-5"
    >
      <span className="text-[16px] font-semibold leading-[19px] break-words lg:text-[18px] lg:leading-[22px]">{service.name}</span>
      <span className="row-span-2 flex h-8 w-8 items-center justify-center rounded-full bg-[#eeff00] lg:row-span-1 lg:h-9 lg:w-9">
        <img src={arrowRight} alt="" aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
      </span>
      <span className="mt-1 flex flex-wrap items-center gap-2 text-[13px] leading-4 text-[#4c5b73] lg:col-span-2 lg:mt-2 lg:flex-col lg:items-start lg:text-[15px] lg:leading-[18px]">
        {copy.pick.line(service.minutes, formatNaira(service.price))}
        <span className={cn('rounded-full py-0.5 text-[11px] font-semibold leading-[13px] lg:py-[3px] lg:text-[12px] lg:leading-[15px]', service.depositMode === 'required' ? 'bg-[#f6ff99] px-2 text-[#070b19] lg:px-2.5' : 'text-[#4c5b73]')}>{deposit}</span>
      </span>
    </button>
  );
}

function YourVisit() {
  const { visit } = copy;
  return (
    <aside className="flex flex-col gap-3.5 rounded-[24px] border border-[#dce2eb] bg-white p-6">
      <h2 className="font-head text-[18px] font-semibold leading-[27px] text-[#070b19]">{visit.title}</h2>
      {([[check, visit.service], [eye, visit.who], [calendar, visit.time]] as const).map(([icon, label]) => (
        <p key={label} className="font-body flex min-h-[42px] items-center gap-3 px-3.5 text-[13px] text-[#4c5b73]">
          <img src={icon} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
          <span className="text-[14px] font-semibold text-[#070b19]">{label}</span>
          {visit.notChosen}
        </p>
      ))}
      <p className="font-body text-[13px] leading-4 text-[#4c5b73]">{visit.note}</p>
    </aside>
  );
}
