import { useEffect, useRef, useState } from 'react';
import { GlassHeading } from '@/components/effects/GlassHeading';
import bellIcon from '@/assets/landing/bell.svg';
import {
  cloudinarySrcSet,
  LANDING_BRINGS_HAND_SRCSET,
  LANDING_BRINGS_HAND_URL,
  LANDING_BRINGS_IDENTITY_URL,
  LANDING_BRINGS_PROOF_URL,
  LANDING_BRINGS_TILE_WIDTHS,
} from '@/data/assets';
import { bringsCopy } from '@/data/landingCopy';
import { cn } from '@/lib/cn';
import { zoomOf } from '@/lib/landingZoom';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { FitBox } from './FitBox';
import { useRevealOnView } from './RevealTag';

const TILE_H = 500;
// scroll distance that moves one row into place
const STEP = 640;
// pinned box: 100px clear of the island, then the 500px tiles
const PIN_TOP = 100;
const PIN_H = PIN_TOP + TILE_H;

const IMAGES = [LANDING_BRINGS_IDENTITY_URL, LANDING_BRINGS_PROOF_URL];
const IMAGE_SRCSETS = IMAGES.map((url) => cloudinarySrcSet(url, LANDING_BRINGS_TILE_WIDTHS));

// per row, from the Figma: tag colours and where the tag sits
const TAGS = [
  { className: 'bg-[#eeff00] text-[#070b19]', top: 120, width: 217.665, height: 68.785 },
  { className: 'bg-[#007782] text-[#dce2eb]', top: 120, width: 208.456, height: 71.091 },
  { className: 'bg-[#eeff00] text-[#070b19]', top: 106, width: 265.671, height: 80.599 },
];

// the bold words drop to their own line on the first two, run on in the third
const BOLD_ON_NEW_LINE = [true, true, false];

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

// each row holds still for a moment before the next one slides in
function dwell(progress: number, rows: number) {
  const scaled = progress * (rows - 1);
  const index = Math.min(rows - 2, Math.floor(scaled));
  const t = clamp01((scaled - index - 0.18) / 0.64);
  const eased = t * t * (3 - 2 * t);
  return (index + eased) / (rows - 1);
}

function TextTile({ index }: { index: number }) {
  const row = bringsCopy.rows[index]!;
  const tag = TAGS[index]!;
  return (
    <div className="font-montserrat relative h-[500px] w-[650px] shrink-0 overflow-hidden bg-white">
      <div className="absolute top-[calc(50%+29.5px)] left-[30px] flex w-[544px] -translate-y-1/2 flex-col gap-5">
        <h3 className={cn('text-[45px] leading-[normal] font-medium text-[rgba(62,62,62,0.8)]', !BOLD_ON_NEW_LINE[index] && 'w-[461px]')}>
          {row.titleLight}{' '}
          <strong className={cn('font-bold text-[rgba(0,0,0,0.8)]', BOLD_ON_NEW_LINE[index] && 'block')}>{row.titleBold}</strong>
        </h3>
        <p className="text-[20px] leading-[normal] font-light text-black">{row.body}</p>
      </div>
      <div data-reveal-row={index} className="tag-reveal absolute left-[30px] flex items-center justify-center" style={{ top: tag.top, width: tag.width, height: tag.height }}>
        <p className={cn('rotate-[-9.43deg] px-5 py-[5px] text-[20px] font-medium whitespace-nowrap', tag.className)}>{row.tag}</p>
      </div>
    </div>
  );
}

// tile 3: the hand photo on cyan with the deposit notification as its own piece, so it can
// fade in when the row lands. card sizes from the design
function TemperatureTile() {
  const { deposit } = bringsCopy;
  return (
    <div className="relative h-[500px] w-[650px] shrink-0 overflow-hidden bg-[#00f0ff]">
      <img
        src={LANDING_BRINGS_HAND_URL}
        srcSet={LANDING_BRINGS_HAND_SRCSET}
        sizes="674px"
        alt={bringsCopy.rows[2]!.imageAlt}
        width={674}
        height={503}
        loading="lazy"
        decoding="async"
        className="absolute top-[-3px] right-0 h-[503px] w-[674px] max-w-none object-cover"
      />
      <div data-reveal-row={2} className="tag-reveal absolute top-[263px] left-[35px] flex h-[116.11px] w-[269.9px] items-center justify-center">
        <div className="relative flex rotate-[-8.4deg] flex-col rounded-[10px] border border-r border-b-[5px] border-l-[5px] border-black bg-white px-[31px] py-2.5">
          <div className="flex items-center gap-3">
            <span className="flex rounded-full bg-[#007782] p-3">
              <img src={bellIcon} alt="" className="size-[28.8px]" />
            </span>
            <div className="flex w-[128.4px] flex-col gap-1.5">
              <p className="text-[14.4px] font-bold text-[#046e35]">{deposit.amount}</p>
              <p className="font-montserrat text-[10px] text-black">{deposit.from}</p>
            </div>
          </div>
          <span
            aria-hidden="true"
            className="absolute top-[25.48px] left-[61.48px] flex size-[13.44px] items-center justify-center rounded-full border-[0.32px] border-[#8b8b8b] bg-[#eeff00] text-[8.47px] leading-[9.68px] font-semibold text-[#070b19]"
          >
            {deposit.count}
          </span>
        </div>
      </div>
    </div>
  );
}

function ImageTile({ index }: { index: number }) {
  if (index === 2) return <TemperatureTile />;
  return (
    <img
      src={IMAGES[index]}
      srcSet={IMAGE_SRCSETS[index]}
      sizes="650px"
      alt={bringsCopy.rows[index]!.imageAlt}
      width={650}
      height={500}
      loading="lazy"
      decoding="async"
      className="block h-[500px] w-[650px] shrink-0 object-cover"
    />
  );
}

// phones and tablets: each heading and its picture stacked, one pair after another
function MobileBrings() {
  const rootRef = useRef<HTMLElement>(null);
  useRevealOnView(rootRef);
  return (
    <section ref={rootRef} id="how-it-works" aria-labelledby="brings-title" className="scroll-mt-24 px-5 pt-12 pb-6 sm:px-8">
      <div className="mx-auto max-w-[650px] text-center">
        <GlassHeading id="brings-title" className="font-serif text-[40px] leading-[44px] tracking-[-1px] text-[#070b19] sm:text-[60px] sm:leading-[62px]">
          {bringsCopy.titleStart} <span className="text-[#007782]">{bringsCopy.titleBrand}</span> {bringsCopy.titleEnd}
        </GlassHeading>
        <p className="font-montserrat mt-5 text-[18px] leading-[24px] tracking-[-0.5px] text-[#8b8b8b] sm:text-[21px] sm:leading-7">{bringsCopy.subtitle}</p>
      </div>
      <div className="font-montserrat mx-auto mt-10 flex max-w-[650px] flex-col gap-14">
        {bringsCopy.rows.map((row, index) => (
          <div key={row.tag}>
            <div data-reveal-row={index} className="tag-reveal w-fit">
              <p className={cn('rotate-[-6deg] px-4 py-1 text-[17px] font-medium whitespace-nowrap', TAGS[index]!.className)}>{row.tag}</p>
            </div>
            <h3 className="mt-5 text-[32px] leading-[38px] font-medium text-[rgba(62,62,62,0.8)]">
              {row.titleLight} <strong className="font-bold text-[rgba(0,0,0,0.8)]">{row.titleBold}</strong>
            </h3>
            <p className="mt-3 text-[17px] leading-[24px] font-light text-black">{row.body}</p>
            <div className="mt-6">
              {index === 2 ? (
                <FitBox width={650} height={500}>
                  <TemperatureTile />
                </FitBox>
              ) : (
                <img
                  src={IMAGES[index]}
                  srcSet={IMAGE_SRCSETS[index]}
                  sizes="(min-width: 690px) 650px, 100vw"
                  alt={row.imageAlt}
                  width={650}
                  height={500}
                  loading="lazy"
                  decoding="async"
                  className="block aspect-[13/10] w-full object-cover"
                />
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

// text on the left climbs while the pictures on the right come down, and each heading
// lands next to its picture. pinned while that plays out, then the page carries on
export function BringsSection() {
  const desktop = useIsDesktop();
  const trackRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLDivElement>(null);
  const [still, setStill] = useState(false);
  const rows = bringsCopy.rows.length;
  const travel = (rows - 1) * TILE_H;

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    setStill(reduce.matches);
    const onChange = () => setStill(reduce.matches);
    reduce.addEventListener('change', onChange);
    return () => reduce.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (still) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const track = trackRef.current;
      if (!track || !textRef.current || !imageRef.current) return;
      const rect = track.getBoundingClientRect();
      // rect is in screen pixels, PIN_H in layout pixels, which differ on zoomed laptops
      const progress = dwell(clamp01(-rect.top / (rect.height - PIN_H * zoomOf(track))), rows);
      textRef.current.style.transform = `translate3d(0, ${-progress * travel}px, 0)`;
      imageRef.current.style.transform = `translate3d(0, ${-(1 - progress) * travel}px, 0)`;
      // a row's tag and floating cards fade in once the row is in place, and out as it slides off
      const reached = rect.top < window.innerHeight * 0.55;
      const current = progress * (rows - 1);
      track.querySelectorAll<HTMLElement>('[data-reveal-row]').forEach((element) => {
        const shown = reached && Math.abs(current - Number(element.dataset.revealRow)) < 0.35;
        if (shown !== element.hasAttribute('data-shown')) element.toggleAttribute('data-shown', shown);
      });
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [still, rows, travel, desktop]);

  const order = bringsCopy.rows.map((_, index) => index);
  if (!desktop) return <MobileBrings />;

  return (
    <section id="how-it-works" aria-labelledby="brings-title" className="scroll-mt-24">
      <div className="mx-auto flex w-[1370px] max-w-full flex-col items-center gap-[26px] text-center">
        <GlassHeading id="brings-title" glassSize={150} className="font-serif text-[82px] leading-[83px] tracking-[-1.5px] whitespace-pre text-[#070b19]">
          {bringsCopy.titleStart}{'  '}
          <span className="text-[#007782]">{bringsCopy.titleBrand}</span> {bringsCopy.titleEnd}
        </GlassHeading>
        <p className="font-montserrat w-[800px] max-w-full text-[25px] leading-[normal] tracking-[-1.5px] text-[#8b8b8b]">{bringsCopy.subtitle}</p>
      </div>

      {still ? (
        <div className="mt-[50px] flex flex-col items-center gap-5">
          {order.map((index) => (
            <div key={index} className="flex gap-5">
              <TextTile index={index} />
              <ImageTile index={index} />
            </div>
          ))}
        </div>
      ) : (
        // pinned 100px down, clear of the island; the -50px puts the tiles the design's 50px under the subtitle
        <div ref={trackRef} className="relative -mt-[50px]" style={{ height: PIN_H + (rows - 1) * STEP }}>
          <div className="sticky top-0 flex justify-center" style={{ height: PIN_H, paddingTop: PIN_TOP }}>
            <div className="flex gap-5">
              <div className="h-[500px] w-[650px] overflow-hidden">
                <div ref={textRef} className="will-change-transform">
                  {order.map((index) => (
                    <TextTile key={index} index={index} />
                  ))}
                </div>
              </div>
              {/* pictures stacked bottom-up, so they come down as the text goes up */}
              <div className="h-[500px] w-[650px] overflow-hidden">
                <div ref={imageRef} className="will-change-transform" style={{ transform: `translate3d(0, ${-travel}px, 0)` }}>
                  {[...order].reverse().map((index) => (
                    <ImageTile key={index} index={index} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
