import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface BeamDividerProps {
  /** the pill in the middle; the beams run round its edge, so give it a fully rounded border */
  children: ReactNode;
  /** the left beam's colour, then the right's */
  colors: readonly [string, string];
  className?: string;
}

// a faint line either side of a pill, with a beam of light on each. the beams run in from the
// ends in their own colours, turn white as they reach the pill, chase each other once round its
// edge in white, then run back out turning into their own colours again. repeats.
// drawn only while on screen; people who've asked for less motion get the plain lines

/** ms for each part of a loop */
const IN = 2400;
const ROUND = 2200;
const OUT = 2400;
const REST = 1000;
const LOOP = IN + ROUND + OUT + REST;
/** px of beam */
const BEAM = 80;

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function hexToRgb(hex: string): [number, number, number] {
  const value = parseInt(hex.replace('#', ''), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** `amount` 0 is the colour, 1 is white */
function towardWhite(rgb: [number, number, number], amount: number) {
  const [r, g, b] = rgb.map((channel) => Math.round(channel + (255 - channel) * amount));
  return `rgb(${r} ${g} ${b})`;
}

interface Geometry {
  width: number;
  height: number;
  /** the pill's left and right x */
  left: number;
  right: number;
}

/**
 * one beam's route, clockwise round the pill. the left beam starts at the left end, the right at
 * the right end; each goes in, once round, and back out the way it came
 */
function route({ width, height, left, right }: Geometry, side: 'left' | 'right') {
  const r = height / 2;
  const y = r;
  // inset half a px so the beam sits on the pill's 1px border
  const t = 0.5;
  const b = height - 0.5;
  if (side === 'left') {
    return [
      `M 0 ${y} L ${left} ${y}`,
      `A ${r - t} ${r - t} 0 0 1 ${left + r} ${t}`,
      `L ${right - r} ${t}`,
      `A ${r - t} ${r - t} 0 0 1 ${right - r} ${b}`,
      `L ${left + r} ${b}`,
      `A ${r - t} ${r - t} 0 0 1 ${left} ${y}`,
      `L 0 ${y}`,
    ].join(' ');
  }
  return [
    `M ${width} ${y} L ${right} ${y}`,
    `A ${r - t} ${r - t} 0 0 1 ${right - r} ${b}`,
    `L ${left + r} ${b}`,
    `A ${r - t} ${r - t} 0 0 1 ${left + r} ${t}`,
    `L ${right - r} ${t}`,
    `A ${r - t} ${r - t} 0 0 1 ${right} ${y}`,
    `L ${width} ${y}`,
  ].join(' ');
}

export function BeamDivider({ children, colors, className }: BeamDividerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [geometry, setGeometry] = useState<Geometry | null>(null);
  const [still] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // where the pill sits; redone when the divider or the pill changes size
  useEffect(() => {
    const root = rootRef.current;
    const pill = pillRef.current;
    if (!root || !pill || still) return;
    const measure = () => {
      // layout px, so the page's laptop zoom doesn't throw the numbers off
      setGeometry({ width: root.offsetWidth, height: pill.offsetHeight, left: pill.offsetLeft, right: pill.offsetLeft + pill.offsetWidth });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(pill);
    return () => observer.disconnect();
  }, [still]);

  // the loop: runs while the divider is on screen
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !geometry) return;
    const sides = (['left', 'right'] as const).map((side, index) => {
      const beam = svg.querySelector<SVGPathElement>(`[data-beam="${side}"]`)!;
      const total = beam.getTotalLength();
      // each beam's own line: the pill may not sit dead centre
      const line = side === 'left' ? geometry.left : geometry.width - geometry.right;
      // what was last written, so a frame only touches styles that changed
      return { beam, total, line, round: total - 2 * line, rgb: hexToRgb(colors[index]!), color: '', hidden: false };
    });

    const place = (path: SVGPathElement, length: number, at: number, total: number) => {
      path.style.strokeDasharray = `${length} ${total + length}`;
      path.style.strokeDashoffset = `${length - at}`;
    };

    let frame = 0;
    let start = 0;
    const draw = (now: number) => {
      start ||= now;
      const t = (now - start) % LOOP;
      // which part of the loop, how far through it, how white the beams are
      let part: 'in' | 'round' | 'out' | 'rest';
      let p: number;
      let white: number;
      if (t < IN) {
        part = 'in';
        p = easeInOut(t / IN);
        white = Math.max(0, (p - 0.85) / 0.15);
      } else if (t < IN + ROUND) {
        part = 'round';
        p = (t - IN) / ROUND;
        white = 1;
      } else if (t < IN + ROUND + OUT) {
        part = 'out';
        p = easeInOut((t - IN - ROUND) / OUT);
        white = Math.max(0, 1 - p / 0.4);
      } else {
        part = 'rest';
        p = 0;
        white = 0;
      }
      for (const side of sides) {
        // how far along its route this beam's head is; resting puts it past the end
        const at =
          part === 'in'
            ? p * side.line
            : part === 'round'
              ? side.line + p * side.round
              : part === 'out'
                ? side.line + side.round + p * side.line
                : 0;
        // whiteness in 5% steps: the eye can't tell finer, and most frames then change nothing
        const color = towardWhite(side.rgb, Math.round(white * 20) / 20);
        // nothing to move while it's hidden for the rest
        if (part !== 'rest') place(side.beam, BEAM, at, side.total);
        if (color !== side.color) {
          side.color = color;
          side.beam.style.stroke = color;
          side.beam.style.filter = `drop-shadow(0 0 4px ${color})`;
        }
        // hidden while resting: the dash pattern repeats, so a parked beam would show
        const hidden = part === 'rest';
        if (hidden !== side.hidden) {
          side.hidden = hidden;
          side.beam.style.visibility = hidden ? 'hidden' : '';
        }
      }
      frame = requestAnimationFrame(draw);
    };

    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry?.isIntersecting) frame = requestAnimationFrame(draw);
    });
    observer.observe(svg);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [geometry, colors]);

  return (
    <div ref={rootRef} className={cn('relative flex items-center justify-center', className)}>
      <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px bg-[linear-gradient(90deg,rgb(255_255_255/0)_0%,rgb(255_255_255/0.35)_50%,rgb(255_255_255/0)_100%)]" />
      <div ref={pillRef} className="relative">
        {children}
      </div>
      {geometry && !still && (
        <svg
          ref={svgRef}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-0 -translate-y-1/2 overflow-visible"
          width={geometry.width}
          height={geometry.height}
          fill="none"
        >
          {(['left', 'right'] as const).map((side) => (
            <path key={side} data-beam={side} d={route(geometry, side)} strokeWidth={1.75} strokeLinecap="round" style={{ strokeDasharray: '0 1' }} />
          ))}
        </svg>
      )}
    </div>
  );
}
