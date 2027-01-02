import { useEffect, useId, useRef, useState, type MouseEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { starNavigate } from '@/components/effects/StarTransition';
import { Button } from '@/components/ui/Button';
import navLogo from '@/assets/landing/nav-logo.svg';
import navLogoWordmark from '@/assets/landing/nav-logo-wordmark.svg';
import { landingNavCopy } from '@/data/landingCopy';
import { GOO_SUPPORTED } from '@/lib/goo';
import { LANDING_STATE } from '@/lib/landingLink';
import { scrollToHash } from '@/lib/smoothScroll';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { GooeyLinks } from './GooeyLinks';
import './landing.css';

const ISLAND_SHADOW = 'drop-shadow(0 10px 24px rgba(7, 11, 25, 0.12))';

const LINKS = [
  { label: landingNavCopy.links.howItWorks, href: '#how-it-works' },
  { label: landingNavCopy.links.whoItsFor, href: '#who-its-for' },
  { label: landingNavCopy.links.forLenders, href: '#for-lenders' },
  { label: landingNavCopy.links.pricing, href: '#pricing' },
  // a page of its own, not a section
  { label: landingNavCopy.links.contact, href: '/contact' },
];

// before launch there's the waitlist, and the rest is on its way
const PRELAUNCH_LINKS = [
  { label: landingNavCopy.links.howItWorks, href: '/waitlist#how-it-works' },
  { label: landingNavCopy.links.whoItsFor, href: '/waitlist#who-its-for' },
  { label: landingNavCopy.links.forLenders, href: '#for-lenders', soon: true },
  { label: landingNavCopy.links.pricing, href: '#pricing', soon: true },
  { label: landingNavCopy.links.contact, href: '/contact' },
];

// the last link in both lists
const CONTACT = LINKS.length - 1;

// scrolled past this many px, the bar folds into the island
const FOLD_AT = 80;
// a section counts as the one you're reading once its top passes this far down the screen
const READING_LINE = 0.45;

// full-width bar at the top of the page; once you scroll it folds into a floating pill
// (logo, Get started, menu). the menu pours out of the pill through a goo filter.
// `prelaunch`: no Sign in or Get started, and it leads to the waitlist
export function LandingHeader({ prelaunch = false }: { prelaunch?: boolean }) {
  const links = prelaunch ? PRELAUNCH_LINKS : LINKS;
  const [scrolledDown, setScrolledDown] = useState(false);
  // below this the five links and two buttons don't fit in one bar, so phones, tablets and
  // small laptops get the island from the start
  const wide = useMediaQuery('(min-width: 1200px)');
  const folded = scrolledDown || !wide;
  const [open, setOpen] = useState(false);
  const filterId = `island-goo-${useId().replace(/:/g, '')}`;
  const menuId = useId();
  const islandRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(-1);
  const navigate = useNavigate();
  const onContact = useLocation().pathname === '/contact';

  // while a click is gliding to a section, the sections it passes don't count
  const gliding = useRef(false);

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      setScrolledDown(window.scrollY > FOLD_AT);
      if (gliding.current) return;
      if (onContact) {
        setActive(CONTACT);
        return;
      }
      const line = window.innerHeight * READING_LINE;
      let reading = -1;
      LINKS.forEach((link, index) => {
        if (!link.href.startsWith('#')) return;
        const section = document.getElementById(link.href.slice(1));
        if (section && section.getBoundingClientRect().top <= line) reading = index;
      });
      setActive(reading);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    // first read on the next frame, after the page has laid out, so loading doesn't force a layout
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [onContact]);

  // back at the top the menu has nothing to hang off
  useEffect(() => {
    if (!folded) setOpen(false);
  }, [folded]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onPointer = (event: PointerEvent) => {
      if (!islandRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  // the menu closes straight away; the page glides to the section
  const pick = (index: number, event: MouseEvent<HTMLAnchorElement>) => {
    const href = links[index]?.href;
    if (!href) return;
    event.preventDefault();
    setOpen(false);
    if (!href.startsWith('#')) {
      if (!onContact || href !== '/contact') starNavigate(href);
      return;
    }
    setActive(index);
    gliding.current = true;
    if (scrollToHash(href, () => (gliding.current = false))) return;
    // on another page (contact): go to the landing page, which scrolls to the section
    gliding.current = false;
    void navigate(`/${href}`);
  };

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center">
      <div
        ref={islandRef}
        data-folded={folded || undefined}
        data-open={open || undefined}
        className="island pointer-events-auto relative"
        // the menu's rows: every link, plus Sign in
        style={{ ['--island-menu-rows' as string]: links.length + (prelaunch ? 0 : 1) }}
      >
        {/* shapes only, under a goo filter so the menu panel melts out of the pill */}
        <svg aria-hidden="true" className="absolute h-0 w-0">
          <defs>
            <filter id={filterId} x="-10%" y="-10%" width="120%" height="140%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="blur" />
              <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="goo" />
              <feComposite in="SourceGraphic" in2="goo" operator="atop" />
            </filter>
          </defs>
        </svg>
        <div
          aria-hidden="true"
          className="island-shapes pointer-events-none absolute inset-0"
          style={folded ? { filter: GOO_SUPPORTED ? `url(#${filterId}) ${ISLAND_SHADOW}` : ISLAND_SHADOW } : undefined}
        >
          <span className="island-bar absolute inset-x-0 top-0 bg-white" />
          <span className="island-panel absolute bg-white" />
        </div>
        <span aria-hidden="true" className="island-rule pointer-events-none absolute inset-x-0 bottom-0 h-px bg-[#edf1f6]" />

        <div className="island-row relative flex items-center">
          <Link to={prelaunch ? '/waitlist' : '/'} state={LANDING_STATE} aria-label={landingNavCopy.home} className="island-logo shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19]">
            {/* Figma's two layers: yellow-star logo, wordmark laid over it at x=56 */}
            <span className="relative block aspect-[150.211/58] h-full">
              <img src={navLogo} alt="" className="absolute inset-0 size-full" />
              <img src={navLogoWordmark} alt="" className="absolute top-0 left-[37.28%] h-full w-[46%]" />
            </span>
          </Link>

          <nav aria-label={landingNavCopy.label} className="island-links" inert={folded || undefined}>
            <GooeyLinks links={links} active={active} onPick={pick} />
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-5">
            {!prelaunch && (
              <>
                <div className="island-signin" inert={folded || undefined}>
                  <Button variant="outline" className="border-2 px-10" onClick={() => starNavigate('/signin')}>
                    {landingNavCopy.signIn}
                  </Button>
                </div>
                <Button className="island-cta px-10 shadow-[0_3px_0_#0b0f19]" onClick={() => starNavigate('/signup')}>
                  {landingNavCopy.getStarted}
                </Button>
              </>
            )}
            <button
              type="button"
              aria-expanded={open}
              aria-controls={menuId}
              aria-label={open ? landingNavCopy.closeMenu : landingNavCopy.openMenu}
              inert={!folded || undefined}
              onClick={() => setOpen((value) => !value)}
              className="island-menu-button grid size-10 shrink-0 place-items-center rounded-full transition-colors hover:bg-[#fdffe3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19]"
            >
              <span aria-hidden="true" className="island-burger">
                <span />
                <span />
              </span>
            </button>
          </div>
        </div>

        <nav id={menuId} aria-label={landingNavCopy.label} className="island-menu relative" inert={!open || undefined}>
          <GooeyLinks
            vertical
            links={links}
            active={active}
            onPick={pick}
            itemClassName="island-menu-item h-12 rounded-xl px-4 text-[17px]"
            itemStyle={(index) => ({ transitionDelay: open ? `${140 + index * 50}ms` : '0ms' })}
          />
          {!prelaunch && (
            <Link
              to="/signin"
              style={{ transitionDelay: open ? `${140 + LINKS.length * 50}ms` : '0ms' }}
              className="island-menu-item flex h-12 items-center rounded-xl px-4 text-[17px] text-[#34415a] transition-colors hover:bg-[#fdffe3] hover:text-[#0b0f19]"
            >
              {landingNavCopy.signIn}
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
