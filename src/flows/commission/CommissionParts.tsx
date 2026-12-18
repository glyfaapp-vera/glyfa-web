// the 17 December redesign's pieces for M-36: the dark default card, rate pills, the split ring

import type { ReactNode } from 'react';
import { TweenNumber } from '@/components/effects/TweenNumber';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { cn } from '@/lib/cn';
import { formatNaira } from '../services/serviceRules';
import { formatMargin } from './commissionRules';

/** the dark card's − and +, the redesign's round buttons */
export function DarkStepper({ label, value, step, max, onChange }: { label: string; value: number; step: number; max: number; onChange: (value: number) => void }) {
  const down = Math.max(0, Math.ceil(value / step) * step - step);
  const up = Math.min(max, Math.floor(value / step) * step + step);
  const round = 'font-body flex h-10 w-10 items-center justify-center rounded-full text-[20px] font-medium transition active:scale-90 disabled:opacity-40 motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eeff00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#070b19]';
  return (
    <div className="flex gap-2">
      <button type="button" aria-label={`Decrease ${label.toLowerCase()}`} disabled={value <= 0} onClick={() => onChange(down)} className={cn(round, 'bg-white/[0.14] text-white hover:bg-white/25')}>
        −
      </button>
      <button type="button" aria-label={`Increase ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(up)} className={cn(round, 'bg-[#eeff00] text-[#070b19] hover:bg-[#f6ff99]')}>
        +
      </button>
    </div>
  );
}

/** the yellow letter disc of the redesign */
export function Initial({ name, className, yellow = false }: { name: string; className?: string; yellow?: boolean }) {
  return (
    <span aria-hidden="true" className={cn('font-body flex shrink-0 items-center justify-center rounded-full font-semibold text-[#070b19]', yellow ? 'bg-[#eeff00]' : 'bg-white shadow-[0_0_0_1px_#eef0f3]', className)}>
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** dark when it's their own, outlined on the default, a dash for the owner */
export function RatePill({ text, own }: { text: string | null; own: boolean }) {
  if (text === null) return <span className="font-body rounded-full px-3 py-1.5 text-[13px] font-semibold leading-4 text-[#666666] shadow-[inset_0_0_0_1px_#e2e4e9]">—</span>;
  return <span className={cn('font-body rounded-full px-3 py-1.5 text-[13px] font-semibold leading-4', own ? 'bg-[#070b19] text-white' : 'text-[#666666] shadow-[inset_0_0_0_1px_#e2e4e9]')}>{text}</span>;
}

/** a row of choices with the dark gooey highlight */
export function DarkChoices<T extends string | number>({ label, options, value, format, onChange, disabled, className, itemClassName }: { label: string; options: readonly T[]; value: T | null; format: (value: T) => string; onChange: (value: T) => void; disabled?: boolean; className?: string; itemClassName?: string }) {
  return (
    <div role="group" aria-label={label} className={cn('relative flex flex-wrap gap-2', className)}>
      <GooeyPill activeKey={value} fill="bg-[#070b19]" />
      {options.map((option) => {
        const on = option === value;
        return (
          <button
            key={String(option)}
            type="button"
            aria-pressed={on}
            data-goo-active={on}
            disabled={disabled}
            onClick={() => onChange(option)}
            className={cn('group font-body h-[34px] rounded-full border px-4 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2', on ? 'border-transparent font-semibold text-white' : 'border-[#e2e4e9] bg-white font-medium text-[#666666] hover:border-[#070b19]', itemClassName)}
          >
            <span className={cn(gooeyLabel, 'justify-center')}>{format(option)}</span>
          </button>
        );
      })}
    </div>
  );
}

const Rings = () => (
  <svg aria-hidden="true" viewBox="0 0 260 260" className="pointer-events-none absolute -top-[110px] right-[-40px] h-[260px] w-[260px] text-white/[0.06] lg:right-10">
    {[40, 70, 100, 128].map((r) => (
      <circle key={r} cx="130" cy="130" r={r} fill="none" stroke="currentColor" strokeWidth="1.5" />
    ))}
  </svg>
);

/** M-36.1's dark card. the stepper is passed in, so it keeps the app's gooey one */
export function DefaultCard({ title, note, percent, stepper }: { title: string; note: string; percent: number; stepper: ReactNode }) {
  return (
    <section className="font-body relative flex items-center gap-4 overflow-hidden rounded-[24px] bg-[#070b19] p-5 text-white lg:px-6">
      <Rings />
      <div className="relative min-w-0 flex-1">
        <h2 className="text-[13px] font-medium leading-4 text-white/60">{title}</h2>
        <p className="font-head mt-1 flex items-baseline gap-0.5 text-[40px] font-semibold leading-[60px]">
          <TweenNumber value={percent} format={String} />
          <span className="text-[20px] leading-[30px] text-[#eeff00]">%</span>
        </p>
        <p className="mt-1 text-[12px] italic leading-[15px] text-white/60">{note}</p>
      </div>
      <div className="relative">{stepper}</div>
    </section>
  );
}

export interface SplitPart {
  label: string;
  amount: number;
}

const RING = 150;
const STROKE = 20;

/** where one visit's money goes: materials, their commission, your margin. a loss shows as no margin */
export function SplitRing({ total, caption, materials, commission, margin, className }: { total: number; caption: string; materials: SplitPart; commission: SplitPart; margin: SplitPart; className?: string }) {
  const r = (RING - STROKE) / 2;
  const length = 2 * Math.PI * r;
  const parts = [
    { ...materials, color: '#d9dce3' },
    { ...commission, color: '#eaff00' },
    { ...margin, color: '#0b0f1a' },
  ];
  const whole = Math.max(1, total);
  let at = 0;
  return (
    <div className={cn('font-body flex items-center gap-[18px] rounded-[26px] bg-white p-5', className)}>
      <div className="relative h-[150px] w-[150px] shrink-0">
        <svg viewBox={`0 0 ${RING} ${RING}`} className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx={RING / 2} cy={RING / 2} r={r} fill="none" stroke="#f1f2f5" strokeWidth={STROKE} />
          {parts.map((part) => {
            const share = Math.max(0, Math.min(part.amount, whole - at)) / whole;
            const start = at;
            at += share * whole;
            return (
              <circle
                key={part.label}
                cx={RING / 2}
                cy={RING / 2}
                r={r}
                fill="none"
                stroke={part.color}
                strokeWidth={STROKE}
                strokeDasharray={`${share * length} ${length}`}
                strokeDashoffset={-(start / whole) * length}
                className="transition-[stroke-dasharray,stroke-dashoffset] duration-500 ease-out motion-reduce:transition-none"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[18px] font-semibold leading-[22px] text-[#070b19]">{formatNaira(total)}</span>
          <span className="mt-0.5 text-[11px] font-medium leading-[13px] text-[#666666]">{caption}</span>
        </div>
      </div>
      <dl className="flex min-w-0 flex-1 flex-col gap-3">
        {parts.map((part, index) => (
          <div key={part.label} className="flex gap-2">
            <span aria-hidden="true" className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: part.color }} />
            <div className="min-w-0 lg:flex lg:flex-1 lg:justify-between lg:gap-3">
              <dt className="text-[12px] leading-[15px] text-[#666666]">{part.label}</dt>
              <dd className={cn('text-[14px] font-semibold leading-[17px]', index === 2 ? (part.amount < 0 ? 'text-[#bf2626]' : 'text-[#147a3d]') : 'text-[#070b19]')}>{index === 2 ? formatMargin(part.amount) : formatNaira(part.amount)}</dd>
            </div>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** a row in the redesign's white cards: icon tile, title and line, then whatever trails */
export function TileRow({ icon, title, text, trailing, muted = false }: { icon: string; title: string; text: string; trailing?: ReactNode; muted?: boolean }) {
  return (
    <>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-[#f4f6fa]">
        <img src={icon} alt="" aria-hidden="true" className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block text-[15px] font-semibold leading-[18px]', muted ? 'text-[#8a8f99]' : 'text-[#070b19]')}>{title}</span>
        <span className={cn('mt-0.5 block text-[13px] leading-4 text-[#666666]', muted && 'italic')}>{text}</span>
      </span>
      {trailing}
    </>
  );
}
