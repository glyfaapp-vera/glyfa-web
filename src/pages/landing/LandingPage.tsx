import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/montserrat/300.css';
import '@fontsource/montserrat/400.css';
import '@fontsource/montserrat/500.css';
import '@fontsource/montserrat/600.css';
import '@fontsource/montserrat/700.css';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { useEffect, useState } from 'react';
import { ProgressiveBlur } from '@/components/effects/ProgressiveBlur';
import { BringsSection } from '@/components/landing/BringsSection';
import { FaqSection } from '@/components/landing/FaqSection';
import { FinalCtaSection } from '@/components/landing/FinalCtaSection';
import { GivesSection } from '@/components/landing/GivesSection';
import { HeroSection } from '@/components/landing/HeroSection';
import { LendersSection } from '@/components/landing/LendersSection';
import { GooeyRise } from '@/components/effects/GooeyRise';
import { PictureSection } from '@/components/landing/PictureSection';
import { PricingSection } from '@/components/landing/PricingSection';
import { Preloader } from '@/components/landing/Preloader';
import { RecordSection } from '@/components/landing/RecordSection';
import { RiseOver } from '@/components/landing/RiseOver';
import { landingZoomFor } from '@/lib/landingZoom';
import { starNavigate } from '@/components/effects/StarTransition';
import { scrollToHash, setScrollEngine } from '@/lib/smoothScroll';
import { LandingFooter } from '@/components/landing/LandingFooter';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { metaCopy } from '@/data/metaCopy';

// glyfaapp.com/ for signed-out visitors
const PRELOADED_KEY = 'glyfa.preloaded';

// once per visit, and never for people who've asked for less motion
const shouldPreload = () => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return sessionStorage.getItem(PRELOADED_KEY) !== '1';
  } catch {
    return true;
  }
};

export function LandingPage() {
  const [preloading, setPreloading] = useState(shouldPreload);

  // back from the terms or a booking page, the tab still shows that page's title
  useEffect(() => {
    document.title = metaCopy.landing.title;
  }, []);

  // while the intro plays: page held at the top, hero animations paused until it lifts
  useEffect(() => {
    if (!preloading) return;
    const html = document.documentElement;
    window.scrollTo(0, 0);
    html.setAttribute('data-preloading', '');
    html.style.overflow = 'hidden';
    return () => {
      html.removeAttribute('data-preloading');
      html.style.overflow = '';
    };
  }, [preloading]);

  const finishPreload = () => {
    try {
      sessionStorage.setItem(PRELOADED_KEY, '1');
    } catch {
      // private mode: it just plays again next time
    }
    setPreloading(false);
  };
  const [zoom, setZoom] = useState(() => landingZoomFor(document.documentElement.clientWidth));
  useEffect(() => {
    // clientWidth leaves out the scrollbar, so the page never ends up wider than the window
    const onResize = () => setZoom(landingZoomFor(document.documentElement.clientWidth));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // once the intro is over and the browser is idle, fetch sign-up and sign-in so
  // "Get started" opens straight away
  useEffect(() => {
    if (preloading) return;
    const fetchSignUp = () => {
      void import('@/flows/signup/SignUpFlow');
      void import('@/flows/signin/SignInFlow');
    };
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(fetchSignUp, { timeout: 4000 });
      return () => window.cancelIdleCallback(handle);
    }
    const timer = window.setTimeout(fetchSignUp, 2000);
    return () => window.clearTimeout(timer);
  }, [preloading]);

  // arriving from another page's nav or footer (/#for-lenders): once the intro's done, glide there
  useEffect(() => {
    if (preloading) return;
    const hash = window.location.hash;
    if (hash.length < 2) return;
    const timer = window.setTimeout(() => scrollToHash(hash), 150);
    return () => window.clearTimeout(timer);
  }, [preloading]);

  // smooth wheel and trackpad scrolling, and the engine the link glides run through.
  // mouse and trackpad only: touch scrolling is already native and smooth, and the engine's
  // per-frame loop would just cost phones battery. skipped for reduced motion too
  useEffect(() => {
    if (preloading) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ autoRaf: true, lerp: 0.09 });
    setScrollEngine({
      scrollTo: (target, options) => lenis.scrollTo(target, { ...options, onComplete: () => options.onComplete?.() }),
    });
    return () => {
      setScrollEngine(null);
      lenis.destroy();
    };
  }, [preloading]);

  // any "#section" link on the page glides there instead of jumping
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
      if (link && scrollToHash(link.getAttribute('href') ?? '')) event.preventDefault();
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  // sign-up, sign-in and contact links (footer, menu, final call to action) get the same star hand-off as
  // the buttons. caught before the router's own link handling; new-tab clicks are left alone
  useEffect(() => {
    const base = import.meta.env.BASE_URL.replace(/\/$/, '');
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href]');
      if (!link || link.target === '_blank' || link.origin !== window.location.origin) return;
      const path = link.pathname.slice(base.length) || '/';
      if (!/^\/(sign(up|in)|contact)(\/|$)/.test(path)) return;
      event.preventDefault();
      event.stopPropagation();
      starNavigate(path);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  return (
    <div className="font-body min-h-screen bg-white text-[#070b19]">
      <LandingHeader />
      {/* sections sit 10px apart, like the frames in the design file. laptops get the
          1440 design shrunk to fit */}
      <div style={{ zoom }}>
      <main className="flex flex-col gap-2.5">
        <HeroSection />
        <BringsSection />
        <GivesSection />
        <PictureSection />
        <RecordSection />
        {/* the lenders' navy rises into the section above with a gooey edge as it scrolls up */}
        <div className="relative">
          <GooeyRise color="#070b19" />
          {/* pricing slides up over the lenders like a card laid on top. no 10px gap between
              them: it would show as a white line between two dark sections */}
          <RiseOver under={<LendersSection />} over={<PricingSection />} />
        </div>
        {/* the FAQ's white rises into the dark pricing section the same way, kept short so it
            stays in the empty strip under the partner footnote */}
        <div className="relative">
          <GooeyRise color="#ffffff" reach="80px" />
          <FaqSection onTalkToUs={() => starNavigate('/contact')} />
        </div>
        <FinalCtaSection />
      </main>
      <div className="mt-2.5">
        <LandingFooter />
      </div>
      </div>
      <ProgressiveBlur />
      {preloading && <Preloader onDone={finishPreload} />}
    </div>
  );
}
