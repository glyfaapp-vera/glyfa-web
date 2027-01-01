import { useEffect, useRef } from 'react';
import face1 from '@/assets/launch/face-1.webp';
import face2 from '@/assets/launch/face-2.webp';
import face3 from '@/assets/launch/face-3.webp';
import face4 from '@/assets/launch/face-4.webp';
import face5 from '@/assets/launch/face-5.webp';
import mark from '@/assets/launch/mark.svg';
import stopBack from '@/assets/launch/stop-back.svg';
import stopBoarder from '@/assets/launch/stop-boarder.svg';
import stopBus from '@/assets/launch/stop-bus.svg';
import stopFront from '@/assets/launch/stop-front.svg';
import tradeBarber from '@/assets/launch/trade-barber.webp';
import tradeBraider from '@/assets/launch/trade-braider.webp';
import tradeHair from '@/assets/launch/trade-hair.webp';
import tradeLash from '@/assets/launch/trade-lash.webp';
import tradeMakeup from '@/assets/launch/trade-makeup.webp';
import tradeNails from '@/assets/launch/trade-nails.webp';
import tradeTailor from '@/assets/launch/trade-tailor.webp';
import { BlurText } from '@/components/effects/BlurText';
import { CountUp } from '@/components/effects/CountUp';
import { LaunchShell } from '@/components/launch/LaunchShell';
import { PhoneForm } from '@/components/launch/PhoneForm';
import { BlurHeading, Reveal } from '@/components/launch/Reveal';
import { StepsSection } from '@/components/launch/StepsSection';
import { StreetScene } from '@/components/launch/StreetScene';
import { useInView } from '@/components/launch/useInView';
import { WhySection } from '@/components/launch/WhySection';
import { launchCopy } from '@/data/launchCopy';
import { metaCopy } from '@/data/metaCopy';
import { cn } from '@/lib/cn';
import { formatStat, useBusinessCount } from '@/lib/landingStats';
import { usePageDescription } from '@/lib/pageMeta';
import { scrollToTarget } from '@/lib/smoothScroll';

// the public waitlist (Waitlist · Glyfa.fig, 31 Dec 2026), 1440 and 390 wide

const HERO_FIELD = 'join';
const FACES = [face1, face2, face3, face4, face5];

// the seven photos hang in an arch on desktop and scroll sideways on phones
const TRADES = [
  { name: 'hair', photo: tradeHair, drop: 0 },
  { name: 'barber', photo: tradeBarber, drop: 44 },
  { name: 'lash', photo: tradeLash, drop: 76 },
  { name: 'braider', photo: tradeBraider, drop: 92 },
  { name: 'makeup', photo: tradeMakeup, drop: 76 },
  { name: 'tailor', photo: tradeTailor, drop: 44 },
  { name: 'nails', photo: tradeNails, drop: 0 },
] as const;

/** the landing page's business count */
function Count() {
  const count = useBusinessCount();
  const figure = formatStat(true);
  return (
    <div className={cn('mx-auto flex w-fit items-center gap-3.5 rounded-full border border-[#dce2eb] bg-white p-2 pr-7 transition-opacity duration-500', count === null && 'opacity-0')}>
      <span aria-hidden="true" className="flex">
        {FACES.map((face, index) => (
          <img key={face} src={face} alt="" className={cn('size-9 rounded-full border-[2.5px] border-white object-cover', index > 0 && '-ml-3')} />
        ))}
      </span>
      <span className="text-left">
        <span className="block text-[14px] leading-[17px] font-bold">
          {count !== null && <CountUp value={count} format={(value) => launchCopy.hero.count(figure(value))} className="tabular-nums" />}
        </span>
        <span className="block text-[13px] leading-4 text-[#4c5b73]">{launchCopy.hero.countLine}</span>
      </span>
    </div>
  );
}

function Hero() {
  const copy = launchCopy.hero;
  return (
    <section className="relative overflow-hidden">
      {/* soft cyan and yellow light. gradients, not blurs: a blur this size makes phones stutter */}
      <div aria-hidden="true" className="absolute top-[-90px] left-[-260px] size-[540px] bg-[radial-gradient(closest-side,rgba(0,240,255,0.22),rgba(0,240,255,0.12)_50%,transparent)] lg:top-[-90px] lg:left-[-310px] lg:size-[780px]" />
      <div aria-hidden="true" className="absolute top-[30px] right-[-260px] size-[520px] bg-[radial-gradient(closest-side,rgba(238,255,0,0.35),rgba(238,255,0,0.18)_50%,transparent)] lg:top-[-10px] lg:right-[-250px] lg:size-[740px]" />

      <div className="relative mx-auto max-w-[1200px] px-5 pt-10 text-center lg:px-0 lg:pt-[72px]">
        <Count />
        <h1 className="mt-6 font-serif lg:mt-9">
          <span className="block text-[56px] leading-none tracking-[-0.015em] lg:text-[104px] lg:tracking-[-0.02em]">
            <BlurText text={copy.lineOne} /> <br className="lg:hidden" />
            <BlurText text={copy.lineTwo} delay={320} />
          </span>
          <span className="launch-sticker relative mx-auto mt-3.5 flex h-20 w-full max-w-[355px] items-center justify-center gap-3 rounded-[36px] border-[2.5px] border-b-[7px] border-[#070b19] bg-[#eeff00] shadow-[0_0_60px_rgba(238,255,0,0.55)] lg:-left-[5px] lg:mt-4 lg:h-[150px] lg:max-w-[719px] lg:gap-[22px] lg:border-b-[10px]">
            <img src={mark} alt="" className="launch-mark w-8 lg:w-[59px]" />
            <span className="pb-1 text-[56px] leading-none tracking-[-0.02em] italic lg:pb-3 lg:text-[120px]">{copy.sticker}</span>
            <img src={mark} alt="" className="launch-mark w-8 lg:w-[59px]" />
          </span>
          <span className="mx-auto mt-8 block max-w-[345px] text-[30px] leading-[1.12] sm:max-w-none lg:mt-10 lg:text-[52px] lg:leading-[1.1]">
            <BlurText text={copy.lineThree} delay={900} stagger={60} />
          </span>
        </h1>
        <div className="launch-rise-in" style={{ animationDelay: '1000ms' }}>
          <p className="mx-auto mt-4 max-w-[345px] text-[15px] leading-[1.6] text-[#4c5b73] sm:max-w-[560px] lg:mt-5 lg:max-w-[740px] lg:text-[19px]">
            {copy.body} <span className="max-lg:hidden">{copy.bodyMore}</span>
          </p>
          <PhoneForm id={HERO_FIELD} className="mx-auto mt-6 max-w-[480px] lg:mt-10 lg:max-w-[640px]" />
        </div>
      </div>
      <div className="launch-rise-in mt-7 lg:mt-10" style={{ animationDelay: '1150ms' }}>
        <StreetScene />
      </div>
    </section>
  );
}

function Trades() {
  const copy = launchCopy.trades;
  return (
    <section id="who-its-for" className="mx-auto max-w-[1440px] py-16 lg:py-[120px]">
      <div className="px-5 lg:text-center">
        <BlurHeading text={copy.title} className="mx-auto text-[40px] leading-[1.05] tracking-[-0.01em] lg:max-w-[900px] lg:text-[72px] lg:tracking-[-0.015em]" />
        <p className="mx-auto mt-5 text-[15px] leading-[1.6] text-[#4c5b73] lg:mt-4 lg:max-w-[640px] lg:text-[18px]">{copy.body}</p>
      </div>
      <ul className="mt-6 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] lg:mt-14 lg:h-[328px] lg:justify-center lg:gap-4 lg:overflow-visible lg:pb-0 [&::-webkit-scrollbar]:hidden">
        {TRADES.map(({ name, photo, drop }, index) => (
          <li key={name} className="shrink-0 snap-start lg:pt-(--drop)" style={{ ['--drop' as string]: `${drop}px` }}>
            <Reveal wait={index * 70} className="group relative h-[206px] w-[150px] overflow-hidden rounded-[24px] lg:h-[236px] lg:w-[172px]">
              <img src={photo} alt="" loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none" />
              <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 pl-2 text-[12px] leading-[15px] font-semibold">
                <span aria-hidden="true" className={cn('size-2 rounded-full border border-[#070b19]', index % 2 ? 'bg-[#007782]' : 'bg-[#eeff00]')} />
                {copy.names[name]}
              </span>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FinalCta() {
  const copy = launchCopy.cta;
  const artRef = useRef<HTMLDivElement>(null);
  const arrived = useInView(artRef, { once: true, threshold: 0.4 });
  const layer = 'absolute inset-0 max-w-none';
  return (
    <section className="mx-auto max-w-[1440px] px-3 pb-14 lg:px-10 lg:pb-[120px]">
      <div className="relative overflow-hidden rounded-[32px] bg-[#007782] px-5 pt-12 text-white lg:h-[587px] lg:rounded-[40px] lg:px-[72px] lg:pt-[88px]">
        <div className="relative z-10 mx-auto max-w-[480px] lg:mx-0 lg:max-w-[560px]">
          <BlurHeading text={copy.title} className="text-[44px] leading-none tracking-[-0.01em] lg:text-[80px] lg:tracking-[-0.015em]" />
          <p className="mt-[18px] text-[15px] leading-[1.6] text-[#d9f2f5] lg:mt-6 lg:max-w-[500px] lg:text-[18px]">
            <span className="max-lg:hidden">{copy.bodyStart} </span>
            {copy.body}
          </p>
          <PhoneForm onTeal className="mt-[18px] lg:mt-10 lg:max-w-[540px]" />
        </div>
        <div ref={artRef} aria-hidden="true" data-in={arrived || undefined} className="relative mx-auto h-[330px] w-[318px] sm:mr-0 lg:absolute lg:top-[-24px] lg:left-[729px] lg:size-[671px]">
          <div className="absolute top-0 left-[-10px] size-[671px] origin-top-left scale-[0.567] lg:left-0 lg:scale-100">
            <img src={stopBack} alt="" className={layer} />
            <img src={stopBus} alt="" className="launch-stop-bus absolute max-w-none" style={{ left: 176.9, top: 47 }} />
            <img src={stopBoarder} alt="" className={cn(layer, 'launch-stop-boarder')} />
            <img src={stopFront} alt="" className={layer} />
          </div>
        </div>
      </div>
    </section>
  );
}

export function LaunchWaitlistPage() {
  useEffect(() => {
    document.title = metaCopy.launch.title;
  }, []);
  usePageDescription(metaCopy.launch.description);

  const goToField = () => {
    const field = document.getElementById(HERO_FIELD);
    if (!field) return;
    field.focus({ preventScroll: true });
    scrollToTarget(Math.max(0, field.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.4));
  };

  return (
    <LaunchShell onJoin={goToField}>
      <main>
        <Hero />
        <Trades />
        <WhySection />
        <StepsSection />
        <FinalCta />
      </main>
    </LaunchShell>
  );
}
