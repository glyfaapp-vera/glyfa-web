import { useRef, type ReactNode } from 'react';
import coin from '@/assets/launch/coin.svg';
import stepJoin from '@/assets/launch/step-join.svg';
import stepPaid from '@/assets/launch/step-paid.svg';
import stepText from '@/assets/launch/step-text.svg';
import { launchCopy } from '@/data/launchCopy';
import { distanceAtX, makeRoad, placeAt, pointAt, rideKeyframes, steadyRide, timeAt } from '@/lib/roadRide';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { BlurHeading, Reveal } from './Reveal';
import { useInView } from './useInView';
import { useLoops } from './useLoops';

const copy = launchCopy.steps;

// the road under the SIM card in "Step 1", in the illustration's 405 x 324
// prettier-ignore
const ROAD = makeRoad([[-60, 112.5], [187, 254.7], [208, 264.7], [223, 268], [235, 265.6], [256, 256.1], [470, 133]]);
// the coin is the street's, drawn at 71%
const COIN_SCALE = 0.708;
const COIN_ANCHOR = [16.5, 18] as const;
const COIN_START = distanceAtX(ROAD, 317.2);
const COIN_RIDE = steadyRide(ROAD, 52);

const rollCoin = (element: HTMLElement) => {
  const roll = element.animate(rideKeyframes(ROAD, COIN_RIDE, COIN_ANCHOR), { duration: COIN_RIDE.duration, iterations: Infinity });
  roll.currentTime = timeAt(COIN_RIDE, COIN_START);
  return [roll];
};

function JoinArt() {
  const ref = useRef<HTMLDivElement>(null);
  const coinRef = useRef<HTMLImageElement>(null);
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');
  useLoops(coinRef, still ? null : rollCoin, useInView(ref));
  return (
    <div ref={ref} className="relative h-[324px] w-[405px]">
      <img src={stepJoin} alt="" loading="lazy" className="absolute top-0 left-[-52px] max-w-none" />
      <img ref={coinRef} src={coin} alt="" className="absolute top-0 left-0 max-w-none will-change-transform" style={{ width: 46.6 * COIN_SCALE, transform: placeAt(pointAt(ROAD, COIN_START), COIN_ANCHOR) }} />
    </div>
  );
}

function Step({ number, title, body, wait, children }: { number: number; title: string; body: string; wait: number; children: ReactNode }) {
  return (
    <li>
      <Reveal wait={wait}>
        <div aria-hidden="true" className="relative h-[260px] overflow-hidden rounded-[28px] bg-[#f0feff] lg:h-[340px]">
          {/* drawn for the desktop tile, 76.5% of that on phones */}
          <div className="absolute top-4 left-1/2 origin-top -translate-x-1/2 scale-[0.765] lg:top-5 lg:scale-100">{children}</div>
        </div>
        <span aria-hidden="true" className="mt-5 grid size-9 place-items-center rounded-full border-[1.5px] border-[#070b19] bg-[#eeff00] text-[15px] font-bold">
          {number}
        </span>
        <h3 className="mt-5 text-[20px] leading-[1.3] font-semibold lg:text-[24px]">{title}</h3>
        <p className="mt-5 text-[16px] leading-[1.6] text-[#4c5b73]">{body}</p>
      </Reveal>
    </li>
  );
}

export function StepsSection() {
  return (
    <section id="how-it-works" className="mx-auto max-w-[1440px] px-5 py-16 max-lg:max-w-[430px] lg:px-20 lg:pt-32 lg:pb-[120px]">
      <div className="lg:text-center">
        <p className="text-[12px] leading-[15px] font-semibold tracking-[0.12em] text-[#007782] lg:text-[13px] lg:leading-4">{copy.tag}</p>
        <BlurHeading text={copy.title} className="mt-2.5 text-[40px] leading-[1.05] tracking-[-0.01em] lg:mt-4 lg:text-[72px] lg:tracking-[-0.015em]" />
      </div>
      <ol className="mt-8 grid gap-8 lg:mt-16 lg:grid-cols-3">
        <Step number={1} wait={0} {...copy.join}>
          <JoinArt />
        </Step>
        <Step number={2} wait={120} {...copy.text}>
          <img src={stepText} alt="" loading="lazy" className="max-w-none" />
        </Step>
        <Step number={3} wait={240} {...copy.paid}>
          <img src={stepPaid} alt="" loading="lazy" className="max-w-none" />
        </Step>
      </ol>
    </section>
  );
}
