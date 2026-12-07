import { useId } from 'react';

// Tobi's hand-drawn ring, a filled double loop. a thick stroke that follows the loop is
// drawn as a mask, so the ring appears like a pen going round once and closing where it began
const RING_PATH =
  'M1.55873 71.905C20.5978 116.148 203.542 93.3207 211.284 52.2544C223.484 -12.4632 57.0295 -6.57975 33.3046 14.6006C32.4259 15.385 32.5696 16.8341 33.3046 16.5225C97.5983 -10.7374 214.703 6.48149 204.783 52.2544C193.342 87.1235 5.9069 112.069 5.14701 64.0605C4.64668 32.4503 88.5643 2.67684 149.27 12.1687C151.085 11.7765 149.656 10.0614 147.666 9.69767C82.5697 -0.432282 -12.8094 29.6931 1.55873 71.905Z';

// starts where the drawing starts (bottom left), runs along the bottom, up the right,
// back across the top and down to the start
const PEN_PATH = 'M3 70 C 30 104, 196 98, 208 56 C 220 14, 110 -2, 44 10 C 8 18, -6 50, 3 70';

export function HeroRing({ className }: { className?: string }) {
  const maskId = `hero-ring-${useId().replace(/:/g, '')}`;
  return (
    <svg aria-hidden="true" className={className} width="212" height="96" viewBox="0 0 212 96" fill="none" overflow="visible">
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="-20" y="-20" width="252" height="136">
          <path
            className="hero-ring-stroke"
            d={PEN_PATH}
            pathLength={1}
            stroke="white"
            strokeWidth={30}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </mask>
      </defs>
      <path data-glass-path d={RING_PATH} fill="#EEFF00" mask={`url(#${maskId})`} />
    </svg>
  );
}
