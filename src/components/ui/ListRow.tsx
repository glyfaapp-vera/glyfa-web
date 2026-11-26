import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type PillTone = 'neutral' | 'success';

const pillToneClasses: Record<PillTone, string> = {
  neutral: 'bg-[#f2f4f7] text-[#344054]',
  success: 'bg-[#ecfdf3] text-[#027a48]',
};

export function Pill({ tone = 'neutral', children }: { tone?: PillTone; children: ReactNode }) {
  return (
    <span
      className={cn(
        'font-head inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[12.5px] font-semibold lg:px-2 lg:py-0.5 lg:text-[11px]',
        pillToneClasses[tone],
      )}
    >
      {children}
    </span>
  );
}

export interface ListRowProps {
  title: string;
  description?: string;
  /** Right-hand slot: usually a <Pill>, or a small button such as "Sign out". */
  trailing?: ReactNode;
  className?: string;
}

/** Bordered row used for checklists, device lists and status timelines. */
export function ListRow({ title, description, trailing, className }: ListRowProps) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 rounded-[12px] border border-[#e4e7ec] bg-white px-[15px] py-3 lg:px-3.5',
        className,
      )}
    >
      <div className="min-w-0">
        <p className="font-body text-[15px] font-medium text-[#0b0f19] lg:text-[13.5px]">{title}</p>
        {description && (
          <p className="font-body mt-0.5 text-[13px] leading-[1.45] text-[#5b6475] lg:text-[12px]">{description}</p>
        )}
      </div>
      {trailing}
    </div>
  );
}

/** Small pill-shaped action for a ListRow, e.g. "Sign out" or "Add". */
export function PillButton({
  className,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={cn(
        'font-head inline-flex shrink-0 items-center rounded-full bg-[#f2f4f7] px-2.5 py-1 text-[12.5px] font-semibold text-[#344054] transition',
        'hover:bg-[#e4e7ec] disabled:cursor-wait disabled:opacity-60 lg:px-2 lg:py-0.5 lg:text-[11px]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-1',
        className,
      )}
      {...rest}
    />
  );
}
