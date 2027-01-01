import { useLayoutEffect, useRef } from 'react';
import busFront from '@/assets/launch/bus-front.svg';
import busRear from '@/assets/launch/bus-rear.svg';
import coin from '@/assets/launch/coin.svg';
import streetBack from '@/assets/launch/street-back.svg';
import streetFront from '@/assets/launch/street-front.svg';
import streetRider from '@/assets/launch/street-rider.svg';
import streetRoad from '@/assets/launch/street-road.svg';
import streetWalker from '@/assets/launch/street-walker.svg';
import { makeRoad } from '@/lib/roadRide';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { RoadRider } from './RoadRider';
import { useInView } from './useInView';

// "Illustration · Glyfa street" (1440 x 730), cut into layers so the coins and the bus can travel:
// shops and people behind the road, the road, what's on it, then the phone and the front shop,
// which the bus passes behind

const WIDTH = 1440;
const HEIGHT = 730;

// the middle of the yellow road, read off the two rails. it runs off both sides, so things
// leave and come back out of sight
// prettier-ignore
const ROAD = makeRoad([
  [-150, 286.8], [160, 465.6], [188, 477.8], [204, 480.9], [220, 478.5], [248, 466.7],
  [452, 349.9], [476, 338.6], [488, 334.6], [500, 333.1], [516, 335.8], [544, 347.8],
  [788, 487.7], [812, 498.8], [834, 503.9], [852, 500.9], [880, 488.7],
  [1056, 387.3], [1088, 371.7], [1112, 366], [1136, 371.7], [1168, 387.4], [1590, 631.3],
]);

// one speed for everything, so they keep the spacing they're drawn with
const SPEED = 72;
// the last one starts out of sight, to fill the gap before the first comes round again
const COINS_X = [40.3, 345.3, 985.3, 1255.3, 1530];
const COIN_ANCHOR = [23.3, 25.5] as const;
const BUS_X = 667.3;
const BUS_ANCHOR = [98.3, 138.5] as const;

// phones show the middle of the street at half size (720 wide in a 390 x 330 window)
const PHONE_SCALE = 0.5;
const PHONE_LEFT = 130 / (720 - 390);
const PHONE_CROP = 330 / 365;

export function StreetScene() {
  const boxRef = useRef<HTMLDivElement>(null);
  const artRef = useRef<HTMLDivElement>(null);
  const playing = useInView(boxRef, { margin: '80px' });
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');

  useLayoutEffect(() => {
    const box = boxRef.current;
    const art = artRef.current;
    if (!box || !art) return;
    const fit = () => {
      // layout px, so the page's zoom on laptops isn't counted twice
      const width = box.offsetWidth;
      const scale = Math.max(PHONE_SCALE, width / WIDTH);
      art.style.transform = `translateX(${-(WIDTH * scale - width) * PHONE_LEFT}px) scale(${scale})`;
      box.style.height = `${HEIGHT * scale * (width < 1024 ? PHONE_CROP : 1)}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  // in the design this person stands at the bus door. once the bus moves they're beside the road,
  // so it has to pass in front of them
  const rider = <img src={streetRider} alt="" className="absolute inset-0 size-full max-w-none" />;

  return (
    <div ref={boxRef} aria-hidden="true" className="relative h-[330px] w-full overflow-hidden lg:h-[730px]">
      <div ref={artRef} className="absolute top-0 left-0 origin-top-left" style={{ width: WIDTH, height: HEIGHT }}>
        <img src={streetBack} alt="" className="absolute inset-0 size-full max-w-none" />
        <img src={streetRoad} alt="" className="absolute inset-0 size-full max-w-none" />
        <img src={streetWalker} alt="" className="absolute inset-0 size-full max-w-none" />
        {!still && rider}
        {COINS_X.map((x) => (
          <RoadRider key={x} road={ROAD} anchor={COIN_ANCHOR} startX={x} speed={SPEED} playing={playing}>
            <img src={coin} alt="" className="max-w-none" />
          </RoadRider>
        ))}
        <RoadRider
          road={ROAD}
          anchor={BUS_ANCHOR}
          startX={BUS_X}
          speed={SPEED}
          playing={playing}
          rear={<img src={busRear} alt="" className="launch-bus max-w-none" />}
        >
          <img src={busFront} alt="" className="launch-bus max-w-none" />
        </RoadRider>
        {still && rider}
        <img src={streetFront} alt="" className="absolute inset-0 size-full max-w-none" />
      </div>
    </div>
  );
}
