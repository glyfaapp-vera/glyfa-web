import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import coin from '@/assets/launch/coin.svg';
import busRear from '@/assets/launch/street/bus-rear.svg?raw';
import bus from '@/assets/launch/street/bus.svg?raw';
import notes from '@/assets/launch/street/notes.svg';
import person1 from '@/assets/launch/street/person-1.svg?raw';
import person2 from '@/assets/launch/street/person-2.svg?raw';
import person3 from '@/assets/launch/street/person-3.svg?raw';
import person4 from '@/assets/launch/street/person-4.svg?raw';
import person5 from '@/assets/launch/street/person-5.svg?raw';
import phone from '@/assets/launch/street/phone.svg?raw';
import platform1 from '@/assets/launch/street/platform-1.svg';
import platform2 from '@/assets/launch/street/platform-2.svg';
import platform3 from '@/assets/launch/street/platform-3.svg';
import platform4 from '@/assets/launch/street/platform-4.svg';
import platform5 from '@/assets/launch/street/platform-5.svg';
import platform6 from '@/assets/launch/street/platform-6.svg';
import rider from '@/assets/launch/street/rider.svg?raw';
import roadArt from '@/assets/launch/street/road.svg';
import shop from '@/assets/launch/street/shop.svg?raw';
import stack from '@/assets/launch/street/stack.svg';
import tree1 from '@/assets/launch/street/tree-1.svg';
import tree2 from '@/assets/launch/street/tree-2.svg';
import walker from '@/assets/launch/street/walker.svg?raw';
import {
  burstKeyframes,
  distanceAtX,
  makeRoad,
  placeAt,
  pointAt,
  rideKeyframes,
  steadyRide,
  stoppingRide,
  timeAt,
  viewKeyframes,
  wheelKeyframes,
} from '@/lib/roadRide';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { useInView } from './useInView';
import { useLoops } from './useLoops';

// "Illustration · Glyfa street" (1440 x 730), cut into its objects. money travels the road, and the
// shops and the phone react as each coin passes. three layers: what's behind the road, the road and
// its traffic, and what's in front, which the bus drives behind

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

// where the design draws the coins. the last one starts out of sight, to fill the gap before the
// first comes round again
const COINS = [40.3, 345.3, 985.3, 1255.3, 1530].map((x) => distanceAtX(ROAD, x));
const COIN_ANCHOR = [23.3, 25.5] as const;
const COIN_RIDE = steadyRide(ROAD, 72);
/** one loop of the whole street */
const LOOP = COIN_RIDE.duration;

// the bus waits just short of the person by the middle shop. its trip takes as long as a coin's, so
// every loop is the same
const BUS_STOP = distanceAtX(ROAD, 640);
const BUS_HOLD = 2600;
const BUS_RIDE = stoppingRide(ROAD, { stop: BUS_STOP, brake: 110, hold: BUS_HOLD, duration: LOOP });
const BUS_ANCHOR = [98.3, 138.5] as const;
/** where the design draws it */
const BUS_DRAWN = distanceAtX(ROAD, 667.3);
const WHEEL_RADIUS = 15;
/** road px over which one view of the bus changes to the other at a bend */
const BLEND = 14;

/** when the coins go past a place on the road, with the coin's turn */
const passes = (x: number) => COINS.map((start) => (((distanceAtX(ROAD, x) - start) / ROAD.length) * LOOP + LOOP) % LOOP).sort((a, b) => a - b);

// each shop is paid as a coin goes past this x. the third is where the road comes over its roof
const SHOPS = [
  { at: [50.8, 151], coinX: 190, wait: 380 },
  { at: [701.1, 126], coinX: 850, wait: 640 },
  { at: [961.6, 372], coinX: 1085, wait: 760 },
] as const;
/** behind the phone */
const PHONE_X = 470;

const loop: KeyframeAnimationOptions = { duration: LOOP, iterations: Infinity };

function startTraffic(stage: HTMLElement): Animation[] {
  const all = <T extends Element>(selector: string, root: Element = stage) => [...root.querySelectorAll<T>(selector)];
  const loops: Animation[] = [];
  const play = (element: Element | undefined, frames: Keyframe[], from = 0) => {
    if (!element) return;
    const animation = element.animate(frames, loop);
    animation.currentTime = from;
    loops.push(animation);
  };

  all('[data-coin]').forEach((element, index) => play(element, rideKeyframes(ROAD, COIN_RIDE, COIN_ANCHOR), timeAt(COIN_RIDE, COINS[index]!)));

  // it starts at the stop and soon sets off
  const busFrom = timeAt(BUS_RIDE, BUS_STOP) + BUS_HOLD * 0.55;
  const views = viewKeyframes(ROAD, BUS_RIDE, BLEND);
  play(all('[data-bus]')[0], rideKeyframes(ROAD, BUS_RIDE, BUS_ANCHOR), busFrom);
  play(all('[data-bus-view="front"]')[0], views.front, busFrom);
  play(all('[data-bus-view="rear"]')[0], views.rear, busFrom);
  all('[data-bus-view="front"] .wheel').forEach((wheel) => play(wheel, wheelKeyframes(BUS_RIDE, WHEEL_RADIUS), busFrom));
  all('[data-bus-view="rear"] .wheel').forEach((wheel) => play(wheel, wheelKeyframes(BUS_RIDE, WHEEL_RADIUS, true), busFrom));

  // a wave runs along the awning and "+₦" comes up off it
  all('[data-shop]').forEach((element, index) => {
    const times = passes(SHOPS[index]!.coinX);
    all('.flap', element).forEach((flap, order) =>
      play(
        flap,
        burstKeyframes(times.map((time) => time + order * 60), LOOP, { transform: 'translateY(0)', easing: 'ease-in-out' }, [
          { at: 150, transform: 'translateY(-5px)', easing: 'ease-in-out' },
          { at: 330, transform: 'translateY(2.5px)', easing: 'ease-in-out' },
          { at: 480, transform: 'translateY(-1px)', easing: 'ease-in-out' },
        ]),
      ),
    );
    play(
      all(`[data-paid="${index}"]`)[0],
      burstKeyframes(times.map((time) => time + 180), LOOP, { opacity: 0, transform: 'translateY(16px) scale(0.5)', easing: 'cubic-bezier(0.34, 1.5, 0.64, 1)' }, [
        { at: 300, opacity: 1, transform: 'translateY(0) scale(1)', easing: 'linear' },
        { at: 1150, opacity: 1, transform: 'translateY(-14px) scale(1)', easing: 'ease-in' },
        { at: 1500, opacity: 0, transform: 'translateY(-30px) scale(0.9)', easing: 'steps(1, end)' },
      ]),
    );
  });

  // the phone: the screen lights up, the card bumps, and the next row slides in along its slant
  const times = passes(PHONE_X);
  const [handset] = all('[data-phone]');
  play(all('.pulse-screen', handset)[0], burstKeyframes(times, LOOP, { opacity: 0, easing: 'ease-out' }, [{ at: 220, opacity: 0.6, easing: 'ease-in-out' }, { at: 1000, opacity: 0 }]));
  play(
    all('.card', handset)[0],
    burstKeyframes(times, LOOP, { transform: 'translateY(0)', easing: 'ease-out' }, [
      { at: 220, transform: 'translateY(-4px)', easing: 'ease-in-out' },
      { at: 560, transform: 'translateY(0)' },
    ]),
  );
  const rows = all('.row', handset);
  rows.forEach((row, order) =>
    play(
      row,
      burstKeyframes(times.filter((_, turn) => turn % rows.length === order).map((time) => time + 200), LOOP, { opacity: 1, transform: 'translate(0, 0)', easing: 'ease-in' }, [
        { at: 180, opacity: 0, transform: 'translate(10px, 5.8px)', easing: 'steps(1, end)' },
        { at: 190, opacity: 0, transform: 'translate(-22px, -12.7px)', easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        { at: 800, opacity: 1, transform: 'translate(0, 0)' },
      ]),
    ),
  );
  return loops;
}

type Place = readonly [left: number, top: number];

interface PieceProps {
  at: Place;
  kind: 'ground' | 'building' | 'person';
  /** ms into the opening */
  wait: number;
  /** a picture, or the drawing itself when parts of it move */
  src?: string;
  drawing?: string;
  style?: CSSProperties;
  mark?: Record<`data-${string}`, string | number>;
}

function Piece({ at: [left, top], kind, wait, src, drawing, style, mark }: PieceProps) {
  const placed = { left, top, ['--wait' as string]: `${wait}ms`, ...style };
  const className = `street-piece street-${kind} absolute max-w-none`;
  // our own files, from the design
  return drawing ? <div className={className} style={placed} {...mark} dangerouslySetInnerHTML={{ __html: drawing }} /> : <img src={src} alt="" className={className} style={placed} />;
}

/** `beat`: seconds between their movements. `left` when the lifted arm is on their left in the drawing */
function Person({ at, drawing, wait, beat, left = false }: { at: Place; drawing: string; wait: number; beat: number; left?: boolean }) {
  return (
    <Piece
      at={at}
      kind="person"
      wait={wait}
      drawing={drawing}
      style={{ ['--beat' as string]: `${beat}s`, ['--elbow' as string]: left ? '100%' : '0%', ['--lift' as string]: left ? '26deg' : '-26deg', ['--nod' as string]: left ? '-8deg' : '8deg' }}
    />
  );
}

const Shop = ({ index }: { index: 0 | 1 | 2 }) => <Piece at={SHOPS[index].at} kind="building" wait={SHOPS[index].wait} drawing={shop} mark={{ 'data-shop': index }} />;

function Paid({ index }: { index: 0 | 1 | 2 }) {
  const [left, top] = SHOPS[index].at;
  return (
    <div className="absolute origin-bottom scale-(--label)" style={{ left: left + 70, top: top + 22 }}>
      <span data-paid={index} className="font-body block rounded-full border-2 border-b-4 border-[#070b19] bg-[#eeff00] px-3 py-1 text-[19px] leading-6 font-semibold text-[#070b19] opacity-0">
        +₦
      </span>
    </div>
  );
}

// phones show the middle of the street at half size (720 wide in a 390 x 330 window)
const PHONE_SCALE = 0.5;
const PHONE_LEFT = 130 / (720 - 390);
const PHONE_CROP = 330 / 365;

/** the opening, up to the moment the traffic sets off */
const OPENING_MS = 1600;
/** how far each layer follows the mouse, in px: behind the road, the road, in front */
const DEPTHS = [4, 7, 12] as const;

export function StreetScene() {
  const boxRef = useRef<HTMLDivElement>(null);
  const artRef = useRef<HTMLDivElement>(null);
  const onScreen = useInView(boxRef, { margin: '80px' });
  const seen = useInView(boxRef, { once: true, threshold: 0.2 });
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');
  const mouse = useMediaQuery('(hover: hover) and (pointer: fine) and (min-width: 1024px)');
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    if (!seen) return;
    const timer = window.setTimeout(() => setMoving(true), OPENING_MS);
    return () => window.clearTimeout(timer);
  }, [seen]);

  useLoops(artRef, still ? null : startTraffic, onScreen && moving);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const art = artRef.current;
    if (!box || !art) return;
    const fit = () => {
      // layout px, so the page's zoom on laptops isn't counted twice
      const width = box.offsetWidth;
      const scale = Math.max(PHONE_SCALE, width / WIDTH);
      art.style.transform = `translateX(${-(WIDTH * scale - width) * PHONE_LEFT}px) scale(${scale})`;
      // "+₦" stays readable when the street is small
      art.style.setProperty('--label', String(Math.min(1.5, Math.max(1, 0.75 / scale))));
      box.style.height = `${HEIGHT * scale * (width < 1024 ? PHONE_CROP : 1)}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  // the layers lean towards the mouse, the nearer ones further
  useEffect(() => {
    const art = artRef.current;
    if (!art || !mouse || still || !onScreen) return;
    const planes = [...art.querySelectorAll<HTMLElement>('[data-depth]')];
    const lean = (x: number, y: number) =>
      planes.forEach((plane) => {
        const depth = DEPTHS[Number(plane.dataset.depth)] ?? 0;
        plane.style.transform = `translate3d(${(x * depth).toFixed(1)}px, ${(y * depth * 0.5).toFixed(1)}px, 0)`;
      });
    const onMove = (event: PointerEvent) => lean((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
    const onLeave = () => lean(0, 0);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      onLeave();
    };
  }, [mouse, still, onScreen]);

  // drawn at the bus door. beside the road the bus passes in front of them, but when nothing
  // moves they stand where the design has them
  const waiting = <Person at={[745, 353]} drawing={rider} wait={1180} beat={4.2} />;

  return (
    <div ref={boxRef} aria-hidden="true" className="relative h-[330px] w-full overflow-hidden lg:h-[730px]">
      <div
        ref={artRef}
        data-open={seen || still || undefined}
        data-moving={moving || still || undefined}
        data-away={!onScreen || undefined}
        className="street absolute top-0 left-0 origin-top-left"
        style={{ width: WIDTH, height: HEIGHT }}
      >
        <div data-depth={0} className="street-plane">
          <Piece at={[26.6, 255]} kind="ground" wait={120} src={platform1} />
          <Shop index={0} />
          <Piece at={[67.5, 296.8]} kind="building" wait={560} src={tree1} />
          <Piece at={[613.3, 230]} kind="ground" wait={360} src={platform2} />
          <Shop index={1} />
          <Piece at={[1156, 245.5]} kind="ground" wait={600} src={platform3} />
          <Piece at={[1226.3, 193.2]} kind="building" wait={840} src={notes} />
          <Piece at={[1390.9, 285.4]} kind="building" wait={940} src={tree2} />
          <Person at={[255, 341.2]} drawing={walker} wait={980} beat={5.1} />
          {!still && waiting}
          <Paid index={0} />
          <Paid index={1} />
        </div>

        <div data-depth={1} className="street-plane">
          <img src={roadArt} alt="" className="street-road absolute inset-0 size-full max-w-none" />
          <div className="street-traffic">
            {COINS.map((start) => (
              <img key={start} data-coin src={coin} alt="" className="absolute top-0 left-0 max-w-none will-change-transform" style={{ transform: placeAt(pointAt(ROAD, start), COIN_ANCHOR) }} />
            ))}
            <div data-bus className="absolute top-0 left-0 will-change-transform" style={{ transform: placeAt(pointAt(ROAD, BUS_DRAWN), BUS_ANCHOR) }}>
              <div data-bus-view="front">
                <div className="launch-bus" dangerouslySetInnerHTML={{ __html: bus }} />
              </div>
              <div data-bus-view="rear" className="absolute inset-0 opacity-0">
                <div className="launch-bus" dangerouslySetInnerHTML={{ __html: busRear }} />
              </div>
            </div>
          </div>
          {still && waiting}
        </div>

        <div data-depth={2} className="street-plane">
          <Piece at={[321.6, 463]} kind="ground" wait={260} src={platform4} />
          <Piece at={[409.5, 260.9]} kind="building" wait={520} drawing={phone} mark={{ 'data-phone': '' }} />
          <Person at={[559, 490]} drawing={person1} wait={1080} beat={4.6} left />
          <Piece at={[921, 475.5]} kind="ground" wait={500} src={platform5} />
          <Shop index={2} />
          <Person at={[995, 520.9]} drawing={person2} wait={1240} beat={5.6} />
          <Piece at={[-6.4, 543]} kind="ground" wait={80} src={platform6} />
          <Piece at={[78.6, 547.1]} kind="building" wait={340} src={stack} />
          <Person at={[149, 543]} drawing={person3} wait={900} beat={6.1} left />
          <Person at={[680, 512.9]} drawing={person4} wait={1140} beat={3.9} />
          <Person at={[1304, 523.2]} drawing={person5} wait={1300} beat={4.9} left />
          <Paid index={2} />
        </div>
      </div>
    </div>
  );
}
