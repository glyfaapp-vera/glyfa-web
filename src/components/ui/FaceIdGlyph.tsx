import './faceid.css';
import { useId, type CSSProperties } from 'react';
import { cn } from '@/lib/cn';

export type FaceIdStatus = 'idle' | 'scanning' | 'success' | 'error';

interface FaceIdGlyphProps {
  status: FaceIdStatus;
  /** dark tile with cyan strokes (unlock), or the pink tile with red strokes (didn't match) */
  tone?: 'dark' | 'fail';
  /** px */
  size?: number;
  className?: string;
}

const TONES = {
  dark: { tile: '#070b18', stroke: '#14e4f2' },
  fail: { tile: '#fff1f0', stroke: '#ff6f61' },
} as const;
const ERROR_STROKE = '#f04438';
const BRAND = '#eeff00';

/**
 * Face ID glyph from Tobi's exports, drawn in code so it can animate: four corner brackets and a
 * face that draw in, a scan band that sweeps while checking, a checkmark that springs in on
 * success, and a red shake on error. Status is announced to screen readers by the screen's text,
 * so the glyph itself is decorative.
 */
export function FaceIdGlyph({ status, tone = 'dark', size = 72, className }: FaceIdGlyphProps) {
  const clipId = `faceid-clip-${useId().replace(/:/g, '')}`;
  const bandId = `faceid-band-${useId().replace(/:/g, '')}`;
  const colors = TONES[tone];
  const stroke = status === 'error' ? ERROR_STROKE : colors.stroke;
  const common = { fill: 'none', stroke, strokeWidth: 3.2, strokeLinecap: 'round' as const, pathLength: 1 };

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 72 72"
      width={size}
      height={size}
      data-status={status}
      className={cn('faceid', className)}
      style={{ '--faceid-travel': '30px' } as CSSProperties}
    >
      <rect x="0" y="0" width="72" height="72" rx="20" fill={colors.tile} />

      <defs>
        <clipPath id={clipId}>
          <rect x="20" y="20" width="32" height="32" rx="6" />
        </clipPath>
        <linearGradient id={bandId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={BRAND} stopOpacity="0" />
          <stop offset="1" stopColor={BRAND} stopOpacity="0.45" />
        </linearGradient>
      </defs>

      {/* scan band, clipped to a rounded frame inside the brackets */}
      <g className="faceid-scan" clipPath={`url(#${clipId})`}>
        <g className="faceid-band">
          <rect x="20" y="10" width="32" height="12" fill={`url(#${bandId})`} />
          <rect x="20" y="21" width="32" height="1.4" fill={BRAND} />
        </g>
      </g>

      <g className="faceid-face">
        <path className="faceid-bracket faceid-stroke" d="M20 28.5V25a4.5 4.5 0 0 1 4.5-4.5H28" {...common} />
        <path className="faceid-bracket faceid-stroke" d="M44 20.5h3.5A4.5 4.5 0 0 1 52 25v3.5" {...common} />
        <path className="faceid-bracket faceid-stroke" d="M52 43.5V47a4.5 4.5 0 0 1-4.5 4.5H44" {...common} />
        <path className="faceid-bracket faceid-stroke" d="M28 51.5h-3.5A4.5 4.5 0 0 1 20 47v-3.5" {...common} />
        <circle className="faceid-feature faceid-stroke" cx="31.2" cy="31.5" r="2" fill={stroke} />
        <circle className="faceid-feature faceid-stroke" cx="40.8" cy="31.5" r="2" fill={stroke} />
        <path className="faceid-smile faceid-stroke" d="M29.5 38.5c3.6 4 9.4 4 13 0" {...common} />
      </g>

      <path className="faceid-check faceid-stroke" d="M26.5 36.5l6.5 6.5 12.5-13" {...common} strokeWidth={4} />
    </svg>
  );
}
