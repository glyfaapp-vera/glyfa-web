import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/montserrat/400.css';
import '@fontsource/montserrat/500.css';
import '@fontsource/montserrat/600.css';
import '@fontsource/montserrat/700.css';
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import navLogoWordmark from '@/assets/landing/nav-logo-wordmark.svg';
import navLogo from '@/assets/landing/nav-logo.svg';
import starWhite from '@/assets/landing/footer-star-white.svg';
import starYellow from '@/assets/landing/footer-star-yellow.svg';
import { DesktopFooter, FooterLink } from '@/components/landing/LandingFooter';
import { Button } from '@/components/ui/Button';
import { footerCopy } from '@/data/landingCopy';
import { launchCopy, launchFooterColumns, launchFooterColumnsShort } from '@/data/launchCopy';
import { landingZoomFor } from '@/lib/landingZoom';
import { scrollToHash } from '@/lib/smoothScroll';
import { useIsDesktop } from '@/lib/useMediaQuery';
import './launch.css';

const copy = launchCopy.nav;

function Logo({ className }: { className: string }) {
  return (
    <span className={`relative block aspect-[150.211/58] ${className}`}>
      <img src={navLogo} alt="" className="absolute inset-0 size-full" />
      <img src={navLogoWordmark} alt="" className="absolute top-0 left-[37.28%] h-full w-[46%]" />
    </span>
  );
}

function ShortFooter() {
  const link = 'text-[13px] leading-4 text-[#4c5b73] transition-colors hover:text-[#007782]';
  return (
    <footer className="font-montserrat relative overflow-hidden bg-[#007782] px-3 pt-10 pb-3">
      <img src={starWhite} alt="" className="ml-5 h-[104px] w-auto" />
      <img src={starYellow} alt="" className="absolute top-[64px] left-[172px] h-[78px] w-auto" />
      <div className="relative -mt-2 rounded-[24px] bg-white px-6 pt-7 pb-6">
        <Link to="/waitlist" aria-label={copy.home} className="block w-fit rounded-md focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:outline-none">
          <Logo className="h-[41px]" />
        </Link>
        <p className="mt-[22px] text-[18px] leading-[22px] font-semibold text-[#070b19]">{footerCopy.tagline}</p>
        <p className="mt-[22px] max-w-[294px] text-[13px] leading-[1.5] text-[#4c5b73]">{footerCopy.description}</p>
        <nav aria-label="Footer" className="mt-[22px] grid grid-cols-2 gap-6">
          {launchFooterColumnsShort.map((column) => (
            <div key={column.title}>
              <h2 className="text-[13px] leading-4 font-semibold text-[#070b19]">{column.title}</h2>
              <ul>
                {column.links.map((item) => (
                  <li key={item.label} className="mt-2.5 leading-4">
                    <FooterLink {...item} className={link} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <p className="mt-[22px] border-t border-[#dce2eb] pt-[22px] text-[12px] leading-[15px] text-[#4c5b73]">{footerCopy.rights(new Date().getFullYear())}</p>
      </div>
    </footer>
  );
}

/** also on the contact page until launch */
export function LaunchFooter() {
  return useIsDesktop() ? <DesktopFooter columns={launchFooterColumns} home="/waitlist" gridClass="grid-cols-[144px_188px_194px_121px]" /> : <ShortFooter />;
}

/** the waitlist pages' bar and footer. `onJoin` shows the bar's button */
export function LaunchShell({ children, onJoin }: { children: ReactNode; onJoin?: () => void }) {
  const [zoom, setZoom] = useState(() => landingZoomFor(document.documentElement.clientWidth));
  useEffect(() => {
    const onResize = () => setZoom(landingZoomFor(document.documentElement.clientWidth));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // arriving from the other page's link (/waitlist#how-it-works)
  useEffect(() => {
    const { hash } = window.location;
    if (hash.length < 2) return;
    const timer = window.setTimeout(() => scrollToHash(hash), 200);
    return () => window.clearTimeout(timer);
  }, []);

  // section links glide when the section is on this page
  const glide = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href*="#"]');
    if (link && scrollToHash(link.hash)) event.preventDefault();
  };

  return (
    <div className="font-montserrat min-h-screen bg-white text-[#070b19]" style={{ zoom }} onClickCapture={glide}>
      <header className="border-b border-[#dce2eb]">
        <div className="mx-auto flex h-[74px] max-w-[1440px] items-center justify-between px-5 lg:h-[94px] lg:px-10">
          <Link to="/waitlist" aria-label={copy.home} className="rounded-md focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:outline-none">
            <Logo className="h-[46px] lg:h-[58px]" />
          </Link>
          <nav aria-label={copy.label} className="flex items-center gap-7">
            <Link to="/waitlist#how-it-works" className="text-[15px] font-medium transition-colors hover:text-[#007782] max-lg:hidden">
              {copy.howItWorks}
            </Link>
            {onJoin && (
              <Button onClick={onJoin} className="h-10 px-[18px] text-[14px] lg:w-[196px]">
                <span className="lg:hidden">{copy.joinShort}</span>
                <span className="max-lg:hidden">{copy.join}</span>
              </Button>
            )}
          </nav>
        </div>
      </header>
      {children}
      <LaunchFooter />
    </div>
  );
}
