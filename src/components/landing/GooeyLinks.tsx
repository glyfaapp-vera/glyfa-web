import { useEffect, useId, useLayoutEffect, useRef, type CSSProperties, type MouseEvent } from 'react';
import { GOO_SUPPORTED } from '@/lib/goo';
import { cn } from '@/lib/cn';
import { footerCopy } from '@/data/landingCopy';

interface GooeyLinksProps {
  /** `soon` ones aren't open yet: a tag, and no link */
  links: readonly { label: string; href: string; soon?: boolean }[];
  /** -1 when no section is in view */
  active: number;
  onPick: (index: number, event: MouseEvent<HTMLAnchorElement>) => void;
  /** a stacked list (the island menu) instead of a row */
  vertical?: boolean;
  className?: string;
  itemClassName?: string;
  itemStyle?: (index: number) => CSSProperties;
}

const BLOBS = 4;
// liquid glass: frosted cool white, a bright rim on top and a soft shade underneath
const GLASS = {
  background: 'linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(226,236,244,0.94) 55%, rgba(243,248,251,0.98) 100%)',
  boxShadow: 'inset 0 0 0 1px rgba(7,11,25,0.07), inset 0 1.5px 0 #ffffff, inset 0 -3px 6px rgba(110,140,165,0.22)',
};
const DROPLET = {
  background: 'radial-gradient(circle at 35% 30%, #ffffff 0%, rgba(228,238,245,0.95) 45%, rgba(190,210,225,0.9) 100%)',
  boxShadow: 'inset 0 0 0 1px rgba(7,11,25,0.08)',
};

type Box = { start: number; size: number; center: number };

// position of an item along the row (or down the list)
function boxOf(item: HTMLElement | null | undefined, vertical: boolean): Box | null {
  if (!item) return null;
  const start = vertical ? item.offsetTop : item.offsetLeft;
  const size = vertical ? item.offsetHeight : item.offsetWidth;
  return { start, size, center: start + size / 2 };
}

function placePill(pill: HTMLElement, box: Box, vertical: boolean) {
  pill.style[vertical ? 'top' : 'left'] = `${box.start}px`;
  pill.style[vertical ? 'height' : 'width'] = `${box.size}px`;
}

// a droplet at `along` on the main axis, nudged `aside` off it
const at = (vertical: boolean, along: number, aside: number) => (vertical ? `translate(${aside}px, ${along}px)` : `translate(${along}px, ${aside}px)`);

// the active glass pill breaks into four droplets that flow along
// a little arc to the link you picked and pool into a new pill there. shapes sit under
// a goo filter so they stay liquid; the link text is outside it and stays crisp
export function GooeyLinks({ links, active, onPick, vertical = false, className, itemClassName, itemStyle }: GooeyLinksProps) {
  const filterId = `links-goo-${useId().replace(/:/g, '')}`;
  const navRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const blobRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const previous = useRef(-1);

  useLayoutEffect(() => {
    const pill = pillRef.current;
    const from = previous.current;
    previous.current = active;
    if (!pill || from === active) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // a quick second pick replaces the first flow rather than piling on top of it
    pill.getAnimations().forEach((animation) => animation.cancel());
    blobRefs.current.forEach((blob) => blob?.getAnimations().forEach((animation) => animation.cancel()));
    const to = boxOf(itemRefs.current[active], vertical);
    const start = boxOf(itemRefs.current[from], vertical);

    const place = () => {
      if (to) placePill(pill, to, vertical);
    };

    // nothing selected now: the pill just melts away
    if (!to) {
      pill.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.5)' }], { duration: reduced ? 0 : 180, fill: 'forwards', easing: 'ease-in' });
      return;
    }

    // first pick, or reduced motion: grow in place
    if (!start || reduced) {
      place();
      pill.animate([{ opacity: 0, transform: 'scale(0.5)' }, { opacity: 1, transform: 'scale(1)' }], {
        duration: reduced ? 0 : 320,
        fill: 'forwards',
        easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)',
      });
      return;
    }

    // the old pill breaks up...
    pill.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.4)' }], { duration: 160, fill: 'forwards', easing: 'ease-in' });

    // ...four blobs flow over...
    const distance = to.center - start.center;
    blobRefs.current.forEach((blob, index) => {
      if (!blob) return;
      // small arcs: the row clips anything taller than the pill, the list has more room
      const lift = (index % 2 ? 1 : -1) * (vertical ? 10 + index * 6 : 3 + index * 1.5);
      blob.animate(
        [
          { transform: `${at(vertical, start.center, 0)} scale(0.6)`, opacity: 0 },
          { transform: `${at(vertical, start.center + distance * 0.12, lift * 0.4)} scale(1.15)`, opacity: 1, offset: 0.15 },
          { transform: `${at(vertical, start.center + distance * 0.55, lift)} scale(1)`, opacity: 1, offset: 0.55 },
          { transform: `${at(vertical, to.center, 0)} scale(0.7)`, opacity: 1, offset: 0.9 },
          { transform: `${at(vertical, to.center, 0)} scale(0.4)`, opacity: 0 },
        ],
        { duration: 420, delay: index * 35, easing: 'cubic-bezier(0.45, 0, 0.25, 1)', fill: 'both' },
      );
    });

    // ...and pool into a new pill as they arrive
    window.setTimeout(place, 160);
    pill.animate([{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'scale(1.06)', offset: 0.7 }, { opacity: 1, transform: 'scale(1)' }], {
      duration: 300,
      delay: 280,
      fill: 'forwards',
      easing: 'cubic-bezier(0.3, 1.2, 0.5, 1)',
    });
  }, [active, vertical]);

  // keep the pill on its link if the layout shifts (fonts loading, window resizing)
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const observer = new ResizeObserver(() => {
      const box = boxOf(itemRefs.current[previous.current], vertical);
      if (box && pillRef.current) placePill(pillRef.current, box, vertical);
    });
    observer.observe(nav);
    return () => observer.disconnect();
  }, [vertical]);

  return (
    <div ref={navRef} className={cn('relative flex', vertical ? 'flex-col' : 'items-center', className)}>
      <svg aria-hidden="true" className="absolute h-0 w-0">
        <defs>
          <filter id={filterId} x="-20%" y="-60%" width="140%" height="220%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>
      <div
        aria-hidden="true"
        data-goo-layer
        className="pointer-events-none absolute inset-0"
        style={GOO_SUPPORTED ? { filter: `url(#${filterId})` } : undefined}
      >
        <span
          ref={pillRef}
          className={cn('absolute opacity-0', vertical ? 'inset-x-0 rounded-xl' : 'top-1/2 -mt-5 h-10 rounded-full')}
          style={GLASS}
        />
        {Array.from({ length: BLOBS }, (_, index) => (
          <span
            key={index}
            ref={(element) => {
              blobRefs.current[index] = element;
            }}
            className={cn(
              'absolute -mt-[11px] -ml-[11px] size-[22px] rounded-full opacity-0',
              vertical ? 'top-0 left-1/2' : 'top-1/2 left-0',
            )}
            style={DROPLET}
          />
        ))}
      </div>
      {links.map((link, index) => link.soon ? (
        <span
          key={link.href}
          style={itemStyle?.(index)}
          className={cn('relative flex items-center gap-1.5 text-[#34415a]', itemClassName ?? 'h-10 rounded-full px-[15px] text-[18px] leading-7')}
        >
          {link.label}
          <span className="rounded-full bg-[#007782] px-1.5 text-[10px] leading-4 font-semibold text-white">
            <span aria-hidden="true">{footerCopy.soon}</span>
            <span className="sr-only">{footerCopy.soonLong}</span>
          </span>
        </span>
      ) : (
        <a
          key={link.href}
          ref={(element) => {
            itemRefs.current[index] = element;
          }}
          href={link.href}
          aria-current={index === active ? 'true' : undefined}
          onClick={(event) => onPick(index, event)}
          style={itemStyle?.(index)}
          className={cn(
            'relative flex items-center transition-colors duration-300',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19]',
            index === active ? 'text-[#070b19]' : 'text-[#34415a] hover:text-[#0b0f19]',
            itemClassName ?? 'h-10 rounded-full px-[15px] text-[18px] leading-7',
          )}
        >
          {link.label}
        </a>
      ))}
    </div>
  );
}
