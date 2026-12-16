import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { publicProfileCopy as copy } from '@/data/shareCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AuthApiError } from '@/services/authTypes';
import { publicProfileApi, type PublicProfile, type PublicService } from '@/services/publicProfileApi';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { formatNaira } from '../services/serviceRules';
import { aboutLine, GLOW, placeLine, ProfileInfo, ProfilePhoto, ProfileStats, VerifiedBadge } from '../share/ProfileParts';
import { useShareActions } from '../share/useShareActions';
import arrowRight from '@/assets/icons/arrow-right.svg';
import calendar from '@/assets/icons/calendar.svg';
import check from '@/assets/icons/check.svg';
import eye from '@/assets/icons/eye.svg';

// M-17.11 and 17.12: where a business's link opens. no sign-in
export function BusinessPage() {
  const { slug = '', step } = useParams();
  if (step !== undefined && step !== 'services') return <NotFoundPage />;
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

  return (
    <div className={cn('relative isolate flex min-h-dvh flex-col', picking ? 'bg-white lg:bg-[#f6f8fa]' : 'bg-[#f6f8fa]')}>
      <div
        aria-hidden="true"
        className={cn('absolute inset-x-0 top-0 -z-10 h-[460px] [mask-image:linear-gradient(#000_55%,transparent)] lg:h-[560px]', picking && 'max-lg:hidden')}
        style={{ backgroundImage: GLOW }}
      />
      {state.status === 'ready' && showContent && state.data ? (
        <SkeletonReveal className="flex flex-1 flex-col">{picking ? <PickService profile={state.data} /> : <ProfileCard profile={state.data} />}</SkeletonReveal>
      ) : (
        <main className="mx-auto w-full max-w-[560px] px-4 pt-16 lg:pt-32">
          {state.status === 'failed' ? <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={retry} /> : showSkeleton && <ListRowsSkeleton rows={4} withPill={false} />}
        </main>
      )}
    </div>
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

// M-17.12. DESIGN-PENDING: no screen to choose who it's with, so it goes to whoever is free soonest
function PickService({ profile }: { profile: PublicProfile }) {
  const navigate = useNavigate();
  const toast = useToast();
  const desktop = useIsDesktop();
  const [findingId, setFindingId] = useState<string | null>(null);
  const { services, slug } = profile;

  async function pick(service: PublicService) {
    setFindingId(service.id);
    try {
      const staffId = await publicProfileApi.findStaff(slug, service.id);
      if (staffId) {
        navigate(`/book/${slug}/${service.id}/${staffId}`);
        return;
      }
      toast({ tone: 'info', title: copy.pick.full(service.name), description: copy.pick.fullBody, topic: 'no-times' });
    } catch (error) {
      toast({ tone: 'error', title: copy.pick.failed, description: requestErrorMessage(error) });
    }
    setFindingId(null);
  }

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
            <AuthHeading title={copy.pick.title} description={copy.pick.body} className="mb-2.5 lg:mb-3 lg:[&_h1]:font-semibold [&>p]:text-[14px] [&>p]:text-[#4c5b73] lg:[&>p]:text-[16px]" />
            {services.length === 0 ? (
              <p className="font-body text-[14px] text-[#4c5b73]">{copy.pick.none}</p>
            ) : (
              <ul className="grid gap-2.5 lg:grid-cols-2 lg:gap-3">
                {services.map((service, index) => (
                  // an odd one out fills its row
                  <li key={service.id} className={index === services.length - 1 && index % 2 === 0 ? 'lg:col-span-2' : undefined}>
                    <ServiceCard service={service} finding={findingId === service.id} disabled={findingId !== null} onPick={() => void pick(service)} />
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

function ServiceCard({ service, finding, disabled, onPick }: { service: PublicService; finding: boolean; disabled: boolean; onPick: () => void }) {
  const deposit = service.depositMode === 'required' ? copy.pick.deposit(formatNaira(service.deposit)) : service.depositMode === 'optional' ? copy.pick.depositOptional : copy.pick.noDeposit;
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={disabled}
      aria-busy={finding || undefined}
      className="group font-body grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-[16px] border border-[#dce2eb] bg-white px-4 py-3.5 text-left text-[#070b19] transition enabled:hover:border-[#007782] enabled:hover:bg-[#fdffe6] enabled:active:scale-[0.99] disabled:cursor-wait motion-reduce:enabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 aria-busy:border-[#007782] aria-busy:bg-[#fdffe6] lg:rounded-[20px] lg:p-5"
    >
      <span className="text-[16px] font-semibold leading-[19px] break-words lg:text-[18px] lg:leading-[22px]">{service.name}</span>
      <span className="row-span-2 flex h-8 w-8 items-center justify-center rounded-full bg-[#eeff00] lg:row-span-1 lg:h-9 lg:w-9">
        {finding ? (
          <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current" />
        ) : (
          <img src={arrowRight} alt="" aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
        )}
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
      {([[check, visit.service], [eye, visit.stylist], [calendar, visit.time]] as const).map(([icon, label]) => (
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
