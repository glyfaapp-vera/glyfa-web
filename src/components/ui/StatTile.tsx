import { CountUp } from '@/components/effects/CountUp';
import { cn } from '@/lib/cn';

/** the design's Home/Stat tile: a count over a short label */
export function StatTile({ value, label, className }: { value: number | string; label: string; className?: string }) {
  return (
    <div className={cn('min-w-0 rounded-[14px] bg-[#f4f6fa] px-3 py-3', className)}>
      <p className="font-head text-[20px] leading-[30px] font-semibold text-[#070b19]">{typeof value === 'number' ? <CountUp value={value} format={(number) => number.toLocaleString('en-NG')} duration={900} /> : value}</p>
      <p className="font-body truncate text-[12px] leading-[15px] text-[#4c5b73]">{label}</p>
    </div>
  );
}
