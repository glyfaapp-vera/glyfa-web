import { useEffect, useId, useRef } from 'react';
import { BADGE, BADGE_CENTRE, BADGE_TICK, DOT, LETTERS, LOGO_VIEWBOX, STAR, STAR_CENTRE } from './preloaderShapes';

// the intro before the landing page, on white:
//   1. the star rolls in from the right like a tyre, still dark
//   2. as it passes, the letters come out backwards (a, f, y, l, g) with a gooey stretch
//   3. the check badge bounces a -> y -> g and onto the star
//   4. it cracks like an egg, and the star fills with yellow from the bottom up
//   5. the dot after "a" and the badge top right appear, then the page is revealed

const INK = '#2C2C2C';
const YELLOW = '#DBBA01';

const ROLL_FROM = 112; // star starts this far right (logo units)
const ROLL_MS = 2300;
const BOUNCE_AT = ROLL_MS + 250;
const BOUNCE_MS = 2200;
const FILL_MS = 720;
const HOLD_MS = 450;
const EXIT_MS = 520;

// the roll's easing, also solved in JS so each letter pops just as the star passes it
const ROLL_EASE = [0.25, 0.35, 0.35, 1] as const;

function cubicBezier([x1, y1, x2, y2]: readonly [number, number, number, number]) {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x: number) => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < x) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}

/** ms into the roll when the star's centre reaches `x` */
function rollTimeAt(x: number) {
  const ease = cubicBezier(ROLL_EASE);
  const needed = 1 - (x - STAR_CENTRE.x) / ROLL_FROM;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (ease(mid) < needed) lo = mid;
    else hi = mid;
  }
  return lo * ROLL_MS;
}

// the badge's hops, relative to where it ends up (top right of the "a")
const land = (x: number, top: number) => ({ dx: x - BADGE_CENTRE.x, dy: top - 5.3 - BADGE_CENTRE.y });
const onA = land(114.4, 25.5);
const onY = land(89.4, 26);
const onG = land(66.3, 25.6);
const onStar = { dx: STAR_CENTRE.x - BADGE_CENTRE.x, dy: STAR_CENTRE.y - BADGE_CENTRE.y };
const at = (dx: number, dy: number, scale = '1, 1') => `translate(${dx}px, ${dy}px) scale(${scale})`;

export function Preloader({ onDone }: { onDone: () => void }) {
  const ids = useId().replace(/:/g, '');
  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });

  useEffect(() => {
    const root = rootRef.current;
    const svg = svgRef.current;
    if (!root || !svg) return;
    const q = <T extends Element>(selector: string) => svg.querySelector<T>(selector)!;
    const timers: number[] = [];
    const later = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));

    // 1. roll in: turning anticlockwise as it travels left, one tyre turn per circumference
    const turns = (ROLL_FROM / 16) * (180 / Math.PI);
    q('[data-star]').animate([{ transform: `translateX(${ROLL_FROM}px) rotate(${turns}deg)` }, { transform: 'translateX(0) rotate(0deg)' }], {
      duration: ROLL_MS,
      easing: `cubic-bezier(${ROLL_EASE.join(',')})`,
      fill: 'both',
    });

    // 2. letters pop out of the star's path as it passes, last letter first
    LETTERS.forEach((letter) => {
      q(`[data-letter="${letter.char}"]`).animate(
        [
          { opacity: 0, transform: 'translate(5px, 4px) scale(0.15)' },
          { opacity: 1, transform: 'translate(0, -1px) scale(1.2)', offset: 0.55 },
          { opacity: 1, transform: 'translate(0, 0) scale(1)' },
        ],
        { duration: 650, delay: rollTimeAt(letter.centre - 4), easing: 'cubic-bezier(0.3, 1.2, 0.5, 1)', fill: 'both' },
      );
    });
    // the goo is for the stretch only, the settled word should be crisp
    later(ROLL_MS + 500, () => q('[data-letters]').removeAttribute('filter'));

    // 3. the badge bounces along the word and onto the star
    const badge = q<SVGGElement>('[data-bouncer]');
    badge.animate(
      [
        { opacity: 0, transform: at(onA.dx, onA.dy - 26) },
        { opacity: 1, transform: at(onA.dx, onA.dy - 26), offset: 0.04 },
        { transform: at(onA.dx, onA.dy, '1.25, 0.75'), offset: 0.2, easing: 'ease-out' },
        { transform: at((onA.dx + onY.dx) / 2, -15), offset: 0.31, easing: 'ease-in' },
        { transform: at(onY.dx, onY.dy, '1.25, 0.75'), offset: 0.43, easing: 'ease-out' },
        { transform: at((onY.dx + onG.dx) / 2, -14), offset: 0.54, easing: 'ease-in' },
        { transform: at(onG.dx, onG.dy, '1.25, 0.75'), offset: 0.66, easing: 'ease-out' },
        { transform: at((onG.dx + onStar.dx) / 2, -24), offset: 0.81, easing: 'ease-in' },
        { opacity: 1, transform: at(onStar.dx, onStar.dy) },
      ],
      { duration: BOUNCE_MS, delay: BOUNCE_AT, fill: 'both' },
    );

    // 4. it breaks on the star like an egg: squash, a splash, and the yellow rises from the bottom
    const impact = BOUNCE_AT + BOUNCE_MS;
    badge.animate([{ opacity: 1, transform: at(onStar.dx, onStar.dy) }, { opacity: 0, transform: at(onStar.dx, onStar.dy + 2, '1.9, 0.25') }], {
      duration: 200,
      delay: impact,
      fill: 'forwards',
      easing: 'ease-out',
    });
    svg.querySelectorAll<SVGCircleElement>('[data-drop]').forEach((drop, index, all) => {
      const angle = (index / all.length) * Math.PI * 2 - Math.PI / 2;
      const reach = 9 + (index % 2) * 4;
      drop.animate(
        [
          { opacity: 1, transform: 'translate(0, 0) scale(1)' },
          { opacity: 0, transform: `translate(${Math.cos(angle) * reach}px, ${Math.sin(angle) * reach}px) scale(0.3)` },
        ],
        // forwards only: with 'both' the first keyframe (opacity 1) would show the drops before the impact
        { duration: 460, delay: impact + 20, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)', fill: 'forwards' },
      );
    });
    q('[data-star-body]').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)', offset: 0.35 }, { transform: 'scale(1)' }], {
      duration: 380,
      delay: impact,
      easing: 'ease-out',
    });
    q('[data-fill]').animate([{ transform: 'translateY(34px)' }, { transform: 'translateY(0)' }], {
      duration: FILL_MS,
      delay: impact + 120,
      easing: 'cubic-bezier(0.45, 0, 0.2, 1)',
      fill: 'both',
    });

    // 5. the full stop and the badge arrive the moment the star is full
    const full = impact + 120 + FILL_MS;
    ['[data-dot]', '[data-badge]'].forEach((selector, index) => {
      q(selector).animate(
        [
          { opacity: 0, transform: 'scale(0)' },
          { opacity: 1, transform: 'scale(1.3)', offset: 0.6 },
          { opacity: 1, transform: 'scale(1)' },
        ],
        { duration: 650, delay: full + index * 140, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)', fill: 'both' },
      );
    });

    // then lift the white away
    const exitAt = full + 800 + HOLD_MS;
    later(exitAt, () => {
      root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: EXIT_MS, easing: 'ease-in-out', fill: 'forwards' });
      svg.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }], { duration: EXIT_MS, easing: 'ease-in', fill: 'forwards' });
    });
    later(exitAt + EXIT_MS, () => doneRef.current());

    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, []);

  // spin and scale about the star's own centre, in logo units
  const aroundStar = { transformBox: 'view-box', transformOrigin: `${STAR_CENTRE.x}px ${STAR_CENTRE.y}px` } as const;
  const aroundBox = { transformBox: 'fill-box', transformOrigin: 'center' } as const;

  return (
    <div ref={rootRef} role="status" aria-label="Loading glyfa" className="fixed inset-0 z-[100] grid place-items-center bg-white">
      <svg ref={svgRef} viewBox={LOGO_VIEWBOX} className="w-[min(78vw,420px)] overflow-visible" aria-hidden="true">
        <defs>
          <filter id={`${ids}-goo`} x="-20%" y="-60%" width="140%" height="220%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="1.4" result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" />
          </filter>
          {/* the yellow rises from the bottom of the star */}
          <clipPath id={`${ids}-fill`}>
            <rect data-fill x="10" y="13.5" width="40" height="34" style={{ transform: 'translateY(34px)' }} />
          </clipPath>
        </defs>

        <g data-letters filter={`url(#${ids}-goo)`}>
          {LETTERS.map((letter) => (
            <g key={letter.char} data-letter={letter.char} style={{ ...aroundBox, opacity: 0 }}>
              {/* the counter is cut out rather than painted white, so the goo only ever sees ink */}
              <path d={letter.hole ? `${letter.shape} ${letter.hole}` : letter.shape} fillRule="evenodd" fill={INK} />
            </g>
          ))}
        </g>

        <g data-star style={aroundStar}>
          <g data-star-body style={aroundStar}>
            {STAR.map((shape, index) => (
              <path key={index} d={shape} fill={INK} />
            ))}
            <g clipPath={`url(#${ids}-fill)`}>
              {STAR.map((shape, index) => (
                <path key={index} d={shape} fill={YELLOW} />
              ))}
            </g>
          </g>
        </g>

        {Array.from({ length: 7 }, (_, index) => (
          <circle key={index} data-drop cx={STAR_CENTRE.x} cy={STAR_CENTRE.y} r={1.3} fill={YELLOW} style={{ opacity: 0 }} />
        ))}

        <path data-dot d={DOT} fill={YELLOW} style={{ ...aroundBox, opacity: 0 }} />
        <g data-badge style={{ ...aroundBox, opacity: 0 }}>
          <path d={BADGE} fill={YELLOW} />
          <path d={BADGE_TICK} fill="#ffffff" />
        </g>
        <g data-bouncer style={{ transformBox: 'view-box', transformOrigin: `${BADGE_CENTRE.x}px ${BADGE_CENTRE.y}px`, opacity: 0 }}>
          <path d={BADGE} fill={YELLOW} />
          <path d={BADGE_TICK} fill="#ffffff" />
        </g>
      </svg>
    </div>
  );
}
