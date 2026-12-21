import type { CSSProperties } from 'react';
import { GlassHeading } from '@/components/effects/GlassHeading';
import { starNavigate } from '@/components/effects/StarTransition';
import { Button } from '@/components/ui/Button';
import {
  LANDING_HERO_PHONE_SRCSET,
  LANDING_HERO_PHONE_URL,
  LANDING_VERIFIED_PHOTO_SRCSET,
  LANDING_VERIFIED_PHOTO_URL,
} from '@/data/assets';
import { heroCopy } from '@/data/landingCopy';
import { cn } from '@/lib/cn';
import { scrollToHash } from '@/lib/smoothScroll';
import { useIsDesktop } from '@/lib/useMediaQuery';
import bellIcon from '@/assets/landing/bell.svg';
import glowCyan from '@/assets/landing/glow-cyan.svg';
import glowYellow from '@/assets/landing/glow-yellow.svg';
import orbitInner from '@/assets/landing/orbit-inner.svg';
import orbitOuter from '@/assets/landing/orbit-outer.svg';
import verifiedIcon from '@/assets/landing/verified.svg';
import warmHalo from '@/assets/landing/warm-halo.svg';
import { FitBox } from './FitBox';
import { HeroRing } from './HeroRing';

// cards arrive one after another; the delay rides on a custom property so the shared
// animation rule can't reset it
const cardDelay = (seconds: number) => ({ '--card-delay': `${seconds}s` }) as CSSProperties;

// the floating cards, each in a box the size of its Figma frame. where the box goes, and
// when it fades in, is up to the layout using it

function BookingCard({ className, delay }: { className?: string; delay: number }) {
  const { booking } = heroCopy;
  return (
    <div className={cn('hero-card flex h-[204.663px] w-[295.177px] items-center justify-center', className)} style={cardDelay(delay)}>
      <div className="relative h-[180px] w-[280px] rotate-[-5.21deg] overflow-hidden rounded-[22px] bg-[#5c69d6] shadow-[2px_1px_15px_0px_rgba(0,0,0,0.1)]">
        <div className="absolute top-10 left-0 h-[140px] w-[280px] rounded-[20px] border border-[#e1e1e1] bg-white" />
        <p className="absolute top-3 left-4 text-[12px] leading-4 font-semibold text-white">{booking.label}</p>
        <p className="absolute top-[54px] left-4 text-[14px] leading-[22px] text-[#4c5b73]">{booking.provider}</p>
        <p className="font-head absolute top-[77px] left-4 text-[20px] leading-[30px] font-semibold text-[#070b19]">{booking.service}</p>
        <div className="absolute top-[121px] left-4 w-[248px] border-t border-dashed border-[#dce2eb]" />
        <p className="absolute top-[138px] left-4 text-[16px] leading-6 font-medium text-[#070b19]">{booking.deposit}</p>
        <span className="font-head absolute top-[132px] left-[164px] flex h-[34px] w-[100px] items-center justify-center rounded-full bg-[#070b19] text-[18px] leading-7 font-semibold text-white">
          {booking.details}
        </span>
      </div>
    </div>
  );
}

function OrderCard({ className, delay }: { className?: string; delay: number }) {
  const { order } = heroCopy;
  return (
    <div className={cn('hero-card flex h-[129.933px] w-[266.531px] items-center justify-center', className)} style={cardDelay(delay)}>
      <div className="relative h-[93.6px] w-[255.6px] rotate-[-8.4deg] rounded-[21.6px] border-[0.5px] border-[#e1e1e1] bg-[#edf1f6]">
        <div className="absolute top-[20.4px] left-[21.6px] flex items-center gap-3">
          <span className="flex rounded-full bg-[#007782] p-3">
            <img src={bellIcon} alt="" className="size-[28.8px]" />
          </span>
          <div className="flex w-[128.4px] flex-col gap-1.5 text-[14.4px]">
            <p className="font-head whitespace-nowrap text-black">{order.title}</p>
            <p className="font-bold text-[#046e35]">{order.amount}</p>
          </div>
        </div>
        <span
          aria-hidden="true"
          className="absolute top-[23.8px] left-[59.8px] flex size-[16.8px] items-center justify-center rounded-full border-[0.4px] border-[#8b8b8b] bg-[#eeff00] text-[10.584px] leading-[12.096px] font-semibold text-[#070b19]"
        >
          {order.count}
        </span>
      </div>
    </div>
  );
}

function JobTag({ className, delay }: { className?: string; delay: number }) {
  return (
    <div className={cn('hero-card flex h-[58.11px] w-[157.607px] items-center justify-center', className)} style={cardDelay(delay)}>
      <p className="font-head rotate-[-8.4deg] rounded-[10px] border-[1.5px] border-b-[4.8px] border-[#007782] bg-white px-[30px] py-2.5 text-[14.4px] whitespace-nowrap text-[#007782]">
        {heroCopy.jobConfirmed}
      </p>
    </div>
  );
}

function VerifiedCard({ className, delay }: { className?: string; delay: number }) {
  return (
    <div className={cn('hero-card h-[220.8px] w-[253.8px]', className)} style={cardDelay(delay)}>
      <div className="absolute top-0 left-[1.8px] h-[220.8px] w-[252px] overflow-hidden rounded-[22.8px] bg-white shadow-[0px_12px_30px_0px_rgba(0,0,0,0.09)]">
        <img
          src={LANDING_VERIFIED_PHOTO_URL}
          srcSet={LANDING_VERIFIED_PHOTO_SRCSET}
          sizes="228px"
          alt={heroCopy.verifiedPhotoAlt}
          width={228}
          height={157}
          loading="lazy"
          className="absolute top-3 left-3 h-[157.2px] w-[228px] rounded-[14.4px] object-cover"
        />
        <p className="absolute top-[177.6px] left-[45.6px] text-[16.8px] leading-[28.8px] font-medium whitespace-nowrap text-[#617088]">
          {heroCopy.verifiedBusiness}
        </p>
        <span aria-hidden="true" className="absolute top-[178.8px] left-[211.2px] text-[19.2px] leading-[28.8px] text-[#617088]">
          ↗
        </span>
      </div>
      <img src={verifiedIcon} alt="" className="absolute top-[149.2px] left-0 size-[33.6px]" />
    </div>
  );
}

function Phone({ className }: { className?: string }) {
  return (
    <img
      src={LANDING_HERO_PHONE_URL}
      srcSet={LANDING_HERO_PHONE_SRCSET}
      sizes="324px"
      fetchPriority="high"
      alt={heroCopy.phoneAlt}
      width={324}
      height={414}
      className={cn('w-[324px]', className)}
    />
  );
}

function Headline({ className }: { className?: string }) {
  return (
    <GlassHeading as="h1" id="hero-title" glassSize={170} className={cn('font-serif text-[#070b19]', className)}>
      {heroCopy.headlineStart}
      <br />
      {heroCopy.headlineWith}{' '}
      <span className="relative inline-block italic text-[#007782]">
        {heroCopy.headlineBrand}
        {/* sized in em so it follows the headline at any size: 212x96 at 82px */}
        <HeroRing className="pointer-events-none absolute top-[-0.073em] left-1/2 h-[1.171em] w-[2.585em] -translate-x-1/2" />
      </span>
    </GlassHeading>
  );
}

// phones and tablets: the same cards around the phone, as one composition scaled to fit
function MobileHero() {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden px-5 pt-[104px] pb-10 sm:px-8">
      <img src={glowCyan} alt="" aria-hidden="true" className="pointer-events-none absolute top-0 -left-[320px] size-[700px] max-w-none" />
      <div className="relative mx-auto flex max-w-[640px] flex-col items-center text-center">
        <Headline className="text-[40px] leading-[44px] tracking-[-1px] sm:text-[66px] sm:leading-[68px] sm:tracking-[-1.5px]" />
        <p className="mt-6 max-w-[520px] text-[17px] leading-[26px] text-[#4c5b73] sm:text-[19px] sm:leading-7">{heroCopy.description}</p>
        <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Button className="h-14 px-[45px] text-[15.68px] shadow-[0_4px_0_#0b0f19] sm:w-auto" fullWidth onClick={() => starNavigate('/signup')}>
            {heroCopy.getStarted}
          </Button>
          <Button
            variant="outline"
            fullWidth
            className="font-body h-14 border-2 border-[#34415a] text-[16px] font-medium sm:w-[178px]"
            onClick={() => scrollToHash('#how-it-works')}
          >
            {heroCopy.seeHowItWorks}
          </Button>
        </div>
      </div>

      {/* as tall as the phone reaches, so the halo is cut on the same line */}
      <FitBox width={720} height={454} className="relative mx-auto mt-10 max-w-[720px]">
        <img src={warmHalo} alt="" aria-hidden="true" className="absolute top-[150px] left-[80px] size-[560px] max-w-none" />
        <Phone className="absolute top-[40px] left-[198px]" />
        <BookingCard className="absolute top-[20px] left-0" delay={0.9} />
        <VerifiedCard className="absolute top-[120px] left-[466px]" delay={1.45} />
        <JobTag className="absolute top-[380px] left-[480px]" delay={2} />
        <OrderCard className="absolute top-[310px] left-[10px]" delay={2.55} />
      </FitBox>
    </section>
  );
}

// positions are the Figma desktop frame's, on a 1440-wide stage kept centred
export function HeroSection() {
  const desktop = useIsDesktop();
  if (!desktop) return <MobileHero />;

  // the section ends where the phone does, so the glow and arcs are cut on the same line as
  // the phone; the space under it is margin
  return (
    <section aria-labelledby="hero-title" className="relative mb-[54px] overflow-hidden pt-[100px]">
      {/* soft glows behind everything */}
      <div aria-hidden="true" className="pointer-events-none absolute top-0 left-1/2 h-full w-[1440px] -translate-x-1/2">
        <img src={glowCyan} alt="" className="absolute top-[63px] left-[-300px] size-[700px] max-w-none" />
        <img src={glowCyan} alt="" className="absolute top-[182px] left-[860px] size-[700px] max-w-none" />
      </div>

      <div className="relative mx-auto flex w-[980px] max-w-full flex-col items-center pt-10 text-center">
        <Headline className="text-[82px] leading-[83px] tracking-[-1.5px]" />

        <p className="mt-[28px] w-[700px] max-w-full text-[20px] leading-7 text-[#4c5b73]">{heroCopy.description}</p>

        <div className="mt-[39px] flex items-center gap-4">
          <Button
            className="h-14 rounded-[11px] px-[45px] text-[15.68px] shadow-[0_4px_0_#0b0f19] lg:h-14 lg:text-[15.68px]"
            onClick={() => starNavigate('/signup')}
          >
            {heroCopy.getStarted}
          </Button>
          <Button
            variant="outline"
            className="font-body h-14 w-[178px] border-2 border-[#34415a] text-[16px] font-medium lg:h-14 lg:text-[16px]"
            onClick={() => scrollToHash('#how-it-works')}
          >
            {heroCopy.seeHowItWorks}
          </Button>
        </div>
      </div>

      {/* the app, with a few moments from a working day around it, arriving one after another */}
      <div className="relative left-1/2 mt-[30px] h-[455px] w-[1440px] -translate-x-1/2">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <img src={glowYellow} alt="" className="absolute top-[208px] left-[-12px] size-[300px] max-w-none" />
          <img src={orbitOuter} alt="" className="absolute top-[125px] left-[285px] size-[870px] max-w-none" />
          <img src={orbitInner} alt="" className="absolute top-[165px] left-[325px] size-[790px] max-w-none" />
          <img src={warmHalo} alt="" className="absolute top-[175px] left-[360px] size-[720px] max-w-none" />
        </div>

        <Phone className="absolute top-[41px] left-[558px]" />
        <BookingCard className="absolute top-[53px] left-[188px]" delay={0.9} />
        <OrderCard className="absolute top-[258px] left-[363px]" delay={1.35} />
        <JobTag className="absolute top-[254px] left-[828.69px]" delay={1.8} />
        <VerifiedCard className="absolute top-[187px] left-[1068.2px]" delay={2.25} />
      </div>
    </section>
  );
}
