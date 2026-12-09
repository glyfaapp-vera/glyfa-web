import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/montserrat/400.css';
import '@fontsource/montserrat/500.css';
import { useEffect } from 'react';
import { Link } from 'react-router';
import { BlurText } from '@/components/effects/BlurText';
import { HeroRing } from '@/components/landing/HeroRing';
import { STAR, STAR_CENTRE } from '@/components/landing/preloaderShapes';
import { holdingCopy as copy } from '@/data/landingCopy';
import glowCyan from '@/assets/landing/glow-cyan.svg';
import glowYellow from '@/assets/landing/glow-yellow.svg';
import navLogo from '@/assets/landing/nav-logo.svg';
import '@/components/landing/landing.css';
import './holdingPage.css';

// what glyfaapp.com shows until launch. the full site carries on at staging.glyfaapp.com

const HOLDING_HOSTS = new Set(['glyfaapp.com', 'www.glyfaapp.com']);

/** glyfaapp.com, or any address opened with ?holding to preview it */
export const showHoldingPage = () =>
  HOLDING_HOSTS.has(window.location.hostname) || new URLSearchParams(window.location.search).has('holding');

const STAR_VIEWBOX = `${STAR_CENTRE.x - 18} ${STAR_CENTRE.y - 18} 36 36`;
const LINK =
  'underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2';

export function HoldingPage() {
  useEffect(() => {
    const before = document.title;
    document.title = copy.pageTitle;
    return () => {
      document.title = before;
    };
  }, []);

  return (
    <div className="font-montserrat relative flex min-h-dvh flex-col overflow-hidden bg-white text-[#070b19]">
      <img
        src={glowCyan}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute -top-[260px] -left-[320px] size-[760px] max-w-none"
      />
      <img
        src={glowYellow}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute -right-[300px] -bottom-[300px] size-[760px] max-w-none"
      />

      {/* the logo file has a white background; multiply drops it onto the glow */}
      <header className="flex justify-center pt-8 sm:pt-10">
        <img src={navLogo} alt="glyfa" width={150} height={58} className="holding-rise h-[46px] w-auto mix-blend-multiply sm:h-[52px]" />
      </header>

      <main className="relative flex flex-1 flex-col items-center justify-center px-5 py-14 text-center sm:px-8">
        {/* the logo's star, slowly turning and breathing */}
        <svg viewBox={STAR_VIEWBOX} aria-hidden="true" className="holding-star size-[72px] overflow-visible sm:size-[88px]">
          <g className="holding-star-spin" style={{ transformBox: 'view-box', transformOrigin: `${STAR_CENTRE.x}px ${STAR_CENTRE.y}px` }}>
            {STAR.map((shape, index) => (
              <path key={index} d={shape} fill="#DBBA01" />
            ))}
          </g>
        </svg>

        <p
          className="holding-rise mt-8 rotate-[-6deg] bg-[#eeff00] px-4 py-1 text-[17px] font-medium sm:text-[20px]"
          style={{ animationDelay: '250ms' }}
        >
          {copy.tag}
        </p>

        <h1 className="mt-8 font-serif text-[44px] leading-[48px] tracking-[-1px] sm:text-[72px] sm:leading-[76px] sm:tracking-[-1.5px]">
          <BlurText text={copy.headlineStart} delay={400} stagger={110} />
          <br />
          <BlurText text={copy.headlineWith} delay={400 + 5 * 110} />{' '}
          <span className="relative inline-block italic text-[#007782]">
            <BlurText text={copy.headlineBrand} delay={400 + 6 * 110} />
            <HeroRing className="pointer-events-none absolute top-[-0.073em] left-1/2 h-[1.171em] w-[2.585em] -translate-x-1/2" />
          </span>
        </h1>

        <p
          className="holding-rise mt-7 max-w-[560px] text-[17px] leading-[27px] text-[#4c5b73] sm:text-[19px] sm:leading-[30px]"
          style={{ animationDelay: '1300ms' }}
        >
          {copy.body}
        </p>

        <p className="holding-rise mt-6 text-[16px] text-[#617088] sm:text-[17px]" style={{ animationDelay: '1450ms' }}>
          {copy.questions}{' '}
          <a href={`mailto:${copy.email}`} className={`font-medium text-[#007782] ${LINK}`}>
            {copy.email}
          </a>
        </p>
      </main>

      <footer
        className="holding-rise relative flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-5 pb-8 text-[14px] text-[#617088]"
        style={{ animationDelay: '1600ms' }}
      >
        <span>{copy.rights}</span>
        <Link to="/terms" className={LINK}>
          {copy.terms}
        </Link>
        <Link to="/privacy" className={LINK}>
          {copy.privacy}
        </Link>
      </footer>
    </div>
  );
}
