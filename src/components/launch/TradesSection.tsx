import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import tradeBarber from '@/assets/launch/trade-barber.webp';
import tradeBraider from '@/assets/launch/trade-braider.webp';
import tradeHair from '@/assets/launch/trade-hair.webp';
import tradeLash from '@/assets/launch/trade-lash.webp';
import tradeMakeup from '@/assets/launch/trade-makeup.webp';
import tradeNails from '@/assets/launch/trade-nails.webp';
import tradeTailor from '@/assets/launch/trade-tailor.webp';
import { launchCopy } from '@/data/launchCopy';
import { cn } from '@/lib/cn';
import { useIsDesktop, useMediaQuery } from '@/lib/useMediaQuery';
import { BlurHeading, Reveal } from './Reveal';
import { useInView } from './useInView';

const copy = launchCopy.trades;

const TRADES = [
  { name: 'hair', photo: tradeHair },
  { name: 'barber', photo: tradeBarber },
  { name: 'lash', photo: tradeLash },
  { name: 'braider', photo: tradeBraider },
  { name: 'makeup', photo: tradeMakeup },
  { name: 'tailor', photo: tradeTailor },
  { name: 'nails', photo: tradeNails },
] as const;

// on desktop the photos hang in an arch and move along it, one place at a time. on phones they
// scroll sideways and stay put
const DROPS = [0, 44, 76, 92, 76, 44, 0] as const;
/** a photo and the gap after it */
const STEP = 188;
const REST_MS = 2600;
const MOVE_MS = 1100;
/** how far past the ends a photo fades, as a share of a step */
const PAST_END = 0.4;

const placeOf = (index: number, turn: number) => (((index - turn) % DROPS.length) + DROPS.length) % DROPS.length;

/** from where the photo is laid out to this place on the arch */
const shift = (index: number, place: number, drop: number) => `translate3d(${(place - index) * STEP}px, ${drop - DROPS[index]!}px, 0)`;
const atPlace = (index: number, place: number) => shift(index, place, DROPS[place]!);

export function TradesSection() {
  const rowRef = useRef<HTMLUListElement>(null);
  const shownTurn = useRef(0);
  const [turn, setTurn] = useState(0);
  const [hovered, setHovered] = useState(false);
  const desktop = useIsDesktop();
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');
  const onScreen = useInView(rowRef, { threshold: 0.4 });
  const moves = desktop && !still;
  const running = moves && onScreen && !hovered;

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => setTurn((now) => now + 1), MOVE_MS + REST_MS);
    return () => window.clearTimeout(timer);
  }, [running, turn]);

  useLayoutEffect(() => {
    if (shownTurn.current === turn) return;
    shownTurn.current = turn;
    if (!moves) return;
    const last = DROPS.length - 1;
    const timing = { duration: MOVE_MS, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' };
    [...(rowRef.current?.children ?? [])].forEach((photo, index) => {
      const from = placeOf(index, turn - 1);
      const to = placeOf(index, turn);
      if (from > 0) {
        photo.animate([{ transform: atPlace(index, from) }, { transform: atPlace(index, to) }], timing);
        return;
      }
      // the first one leaves on the left and comes back in on the right
      photo.animate(
        [
          { transform: atPlace(index, 0), opacity: 1 },
          { transform: shift(index, -PAST_END, -18), opacity: 0, offset: 0.45 },
          { transform: shift(index, last + PAST_END, -18), opacity: 0, offset: 0.45 },
          { transform: atPlace(index, last), opacity: 1 },
        ],
        timing,
      );
    });
  }, [turn, moves]);

  return (
    <section id="who-its-for" className="mx-auto max-w-[1440px] py-16 lg:py-[120px]">
      <div className="px-5 lg:text-center">
        <BlurHeading text={copy.title} className="mx-auto text-[40px] leading-[1.05] tracking-[-0.01em] lg:max-w-[900px] lg:text-[72px] lg:tracking-[-0.015em]" />
        <p className="mx-auto mt-5 text-[15px] leading-[1.6] text-[#4c5b73] lg:mt-4 lg:max-w-[640px] lg:text-[18px]">{copy.body}</p>
      </div>
      <ul
        ref={rowRef}
        onPointerEnter={(event) => setHovered(event.pointerType === 'mouse')}
        onPointerLeave={() => setHovered(false)}
        className="mt-6 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] lg:mt-14 lg:h-[328px] lg:justify-center lg:gap-4 lg:overflow-visible lg:pb-0 [&::-webkit-scrollbar]:hidden"
      >
        {TRADES.map(({ name, photo }, index) => (
          <li
            key={name}
            className="shrink-0 snap-start lg:pt-(--drop)"
            style={{ ['--drop' as string]: `${DROPS[index]}px`, transform: moves ? atPlace(index, placeOf(index, turn)) : undefined }}
          >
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
