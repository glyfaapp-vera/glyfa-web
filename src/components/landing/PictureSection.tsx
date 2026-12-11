import { useEffect, useRef, useState } from 'react';
import { CountUp } from '@/components/effects/CountUp';
import { GlassHeading } from '@/components/effects/GlassHeading';
import { landingStats, pictureCopy, type LandingStat } from '@/data/landingCopy';
import { fetchPublicStats } from '@/services/statsApi';
import { cn } from '@/lib/cn';
import { zoomOf } from '@/lib/landingZoom';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { FitBox } from './FitBox';
import { useRevealOnView } from './RevealTag';
import { PictureArtwork } from './PictureArtwork';

// "Section 5" of the landing .fig (1440 x 1357, plus the pinned scroll). the stage starts
// 389px in, under the heading; the dark band sits 687.8px down it
const BAND_TOP = 687.79;
const BAND_H = 188;

// tags around the tablet: box centre, box size and tilt, all from the Figma
const TAGS = [
  { x: 1318.54, y: 280.95, w: 183.513, h: 95.191, rotate: -18.09 },
  { x: 1305.55, y: 556.1, w: 183.209, h: 84.723, rotate: 14.45 },
  { x: 1329.73, y: 416.06, w: 202.791, h: 81.891, rotate: -12.01 },
  { x: 133.73, y: 328.06, w: 249.856, h: 88.906, rotate: 11.28 },
  { x: 125.59, y: 428.78, w: 205.828, h: 48.639, rotate: 2.01 },
  { x: 137.66, y: 535.69, w: 208.659, h: 83.14, rotate: -12.01 },
] as const;

// the pills come in pairs, one left and one right together, top pair first
const PAIRS = [
  [3, 0],
  [4, 2],
  [5, 1],
] as const;

// while the stage is pinned this much scrolling plays the pairs in, then a short hold
const PIN_SCROLL = 1200;
// a pair's share of the pinned scroll; whatever's left over is the hold at the end
const PAIR_SPAN = 0.26;
const PAIR_FADE = 0.2;
// the stage pins with the pills' middle (420px down it) at the middle of the screen
const PILLS_MIDDLE = 420;
const STAGE_H = 968;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const formatStat = (short: boolean) => (value: number) => {
  if (short && value >= 1000) return `${Math.round(value / 100) / 10}K+`;
  return `${value}+`;
};

/** the landing figures, with the backend's counts swapped in once they arrive */
function useLandingStats(): readonly LandingStat[] {
  const [stats, setStats] = useState(landingStats);
  useEffect(() => {
    let current = true;
    void fetchPublicStats().then((live) => {
      if (!current || !live) return;
      setStats(landingStats.map((stat) => ('live' in stat && stat.live ? { ...stat, value: live[stat.live] } : stat)));
    });
    return () => {
      current = false;
    };
  }, []);
  return stats;
}

function Stats({ className, numberClass, labelClass }: { className?: string; numberClass: string; labelClass: string }) {
  const stats = useLandingStats();
  return (
    <dl className={cn('font-montserrat text-[#00f0ff]', className)}>
      {stats.map((stat) => (
        <div key={stat.label} className="flex flex-col-reverse items-center gap-3 text-center whitespace-nowrap">
          <dt className={cn('font-medium', labelClass)}>{stat.label}</dt>
          <dd className={cn('font-semibold', numberClass)}>
            {'text' in stat ? stat.text : <CountUp value={stat.value} format={formatStat(stat.short)} className="tabular-nums" />}
          </dd>
        </div>
      ))}
    </dl>
  );
}

// phones and tablets: the pills as chips that come in by pairs, the tablet artwork scaled to
// the screen (cropped to the tablet), and the stats on the dark band underneath. no pinning,
// touch scrolling shouldn't get stuck
function MobilePicture() {
  const rootRef = useRef<HTMLElement>(null);
  useRevealOnView(rootRef);
  return (
    <section ref={rootRef} aria-labelledby="picture-title" className="overflow-x-clip pt-12">
      <div className="mx-auto max-w-[650px] px-5 text-center sm:px-8">
        <GlassHeading id="picture-title" className="font-serif text-[40px] leading-[44px] tracking-[-1px] text-[#070b19] sm:text-[60px] sm:leading-[62px]">
          {pictureCopy.title}
        </GlassHeading>
        <p className="font-montserrat mt-5 text-[18px] leading-[24px] tracking-[-0.5px] text-[#8b8b8b] sm:text-[21px] sm:leading-7">{pictureCopy.subtitle}</p>
        <ul className="font-montserrat mt-8 flex flex-wrap justify-center gap-x-3 gap-y-4">
          {PAIRS.flat().map((tagIndex, order) => (
            <li
              key={tagIndex}
              data-reveal-row
              className="tag-reveal"
              style={{ transitionDelay: `${Math.floor(order / 2) * 160}ms` }}
            >
              <span
                className="block border-[0.5px] border-b-[4px] border-l-[4px] border-[#d9d9d9] bg-white px-4 py-1.5 text-[14px] whitespace-nowrap text-[#282828]"
                style={{ rotate: `${(TAGS[tagIndex]?.rotate ?? 0) / 3}deg` }}
              >
                {pictureCopy.tags[tagIndex]}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {/* the stage cropped to the tablet (x 90 to 1350) and to where the band goes dark */}
      <FitBox width={1260} height={900} className="mt-10">
        <div className="absolute top-0 -left-[90px] h-[968px] w-[1440px]">
          <div aria-hidden="true" className="absolute inset-x-0 bg-[#03110f]" style={{ top: BAND_TOP, height: BAND_H }} />
          <PictureArtwork />
        </div>
      </FitBox>
      <div className="bg-[#0d0d0d] px-5 pt-4 pb-14">
        <Stats className="mx-auto flex max-w-[640px] flex-col items-center gap-10 sm:flex-row sm:justify-between sm:gap-6" numberClass="text-[56px] leading-[0.8]" labelClass="text-[18px]" />
      </div>
    </section>
  );
}

export function PictureSection() {
  const desktop = useIsDesktop();
  const stats = useLandingStats();
  const tagRefs = useRef<(HTMLDivElement | null)[]>([]);

  const trackRef = useRef<HTMLDivElement>(null);
  const sticky = useRef<HTMLDivElement>(null);
  const [still, setStill] = useState(false);

  useEffect(() => {
    setStill(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  // the stage pins and you scroll the pills in, a pair at a time. scrolling back reverses it
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      // screen pixels vs layout pixels differ on zoomed laptops
      const zoom = zoomOf(track);
      const pinnedAt = window.innerHeight / 2 - PILLS_MIDDLE * zoom;
      if (sticky.current) sticky.current.style.top = `${window.innerHeight / 2 / zoom - PILLS_MIDDLE}px`;
      const progress = still ? 1 : clamp01((pinnedAt - track.getBoundingClientRect().top) / (PIN_SCROLL * zoom));
      PAIRS.forEach((pair, step) => {
        const shown = clamp01((progress - step * PAIR_SPAN) / PAIR_FADE);
        pair.forEach((tagIndex) => {
          const element = tagRefs.current[tagIndex];
          if (!element) return;
          // each pill slides in from its own side
          const side = (TAGS[tagIndex]?.x ?? 0) < 720 ? -1 : 1;
          element.style.opacity = String(shown);
          element.style.translate = `${(1 - shown) * 28 * side}px ${(1 - shown) * 10}px`;
        });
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
  }, [still, desktop]);

  if (!desktop) return <MobilePicture />;

  return (
    <section aria-labelledby="picture-title" className="overflow-x-clip">
      <div className="mx-auto flex w-[1370px] max-w-full flex-col items-center gap-[26px] text-center tracking-[-1.5px]">
        <GlassHeading id="picture-title" glassSize={150} className="font-serif text-[85px] leading-[83px] whitespace-nowrap text-[#070b19]">
          {pictureCopy.title}
        </GlassHeading>
        <p className="font-montserrat w-[800px] max-w-full text-[25px] leading-[normal] text-[#8b8b8b]">{pictureCopy.subtitle}</p>
      </div>

      {/* the track is the stage plus the scrolling it stays pinned for */}
      <div ref={trackRef} className="relative mt-[250px]" style={{ height: STAGE_H + (still ? 0 : PIN_SCROLL) }}>
      {/* pins with the pills' middle at the middle of the screen, set from the scroll handler */}
      <div ref={sticky} className="sticky h-[968px]">
        {/* the band runs edge to edge on screens wider than the design */}
        <div aria-hidden="true" className="absolute inset-x-0 bg-[#03110f]" style={{ top: BAND_TOP, height: BAND_H }} />

        <div className="absolute inset-y-0 left-1/2 w-[1440px] -translate-x-1/2">
          <PictureArtwork />

          {TAGS.map((tag, index) => (
            <div
              key={pictureCopy.tags[index]}
              ref={(element) => {
                tagRefs.current[index] = element;
              }}
              // placed by corner, since the scroll fade drives `translate`
              className="absolute flex items-center justify-center opacity-0 will-change-[opacity,translate]"
              style={{ left: tag.x - tag.w / 2, top: tag.y - tag.h / 2, width: tag.w, height: tag.h }}
            >
              <p
                className="font-montserrat border-[0.5px] border-b-[5px] border-l-[5px] border-[#d9d9d9] bg-white px-[23px] py-2 text-[16px] leading-[normal] whitespace-nowrap text-[#282828]"
                style={{ rotate: `${tag.rotate}deg` }}
              >
                {pictureCopy.tags[index]}
              </p>
            </div>
          ))}

          <dl className="font-montserrat absolute top-[754.31px] left-1/2 flex -translate-x-1/2 items-start gap-[90.09px] text-[#00f0ff]">
            {stats.map((stat, index) => (
              <div key={stat.label} className={cn('flex flex-col-reverse gap-[19px] whitespace-nowrap', index === 1 ? 'items-center text-center' : 'items-start')}>
                <dt className="text-[21px] leading-[0.75] font-medium">{stat.label}</dt>
                <dd className={cn('text-[72px] leading-[0.75] font-semibold', index === 2 && !('text' in stat) && 'w-[150px]')}>
                  {'text' in stat ? stat.text : <CountUp value={stat.value} format={formatStat(stat.short)} className="tabular-nums" />}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      </div>
    </section>
  );
}
