import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type PillTone = 'neutral' | 'success';

const pillToneClasses: Record<PillTone, string> = {
  neutral: 'bg-[#f2f4f7] text-[#344054]',
  success: 'bg-[#ecfdf3] text-[#067647]',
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
  leading?: ReactNode;
  /** usually a Pill or PillButton */
  trailing?: ReactNode;
  descriptionIsError?: boolean;
  className?: string;
}

export function ListRow({ title, description, leading, trailing, descriptionIsError, className }: ListRowProps) {
  return (
    <div
      className={cn(
        // the design's Auth/List row: radius 14, #dce2eb border, 14/12 text on every screen size
        'flex items-center justify-between gap-3 rounded-[14px] border border-[#dce2eb] bg-white px-[15px] py-3.5',
        className,
      )}
    >
      {leading}
      <div className="min-w-0 flex-1">
        <p className="font-body text-[14px] leading-[22px] font-medium text-[#070b19]">{title}</p>
        {description && (
          <p
            className={cn(
              'font-body mt-0.5 text-[12px] leading-[20px]',
              descriptionIsError ? 'text-[#d92d20]' : 'text-[#4c5b73]',
            )}
          >
            {description}
          </p>
        )}
      </div>
      {trailing}
    </div>
  );
}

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
        // yellow, never grey. the outline is a shadow so the pill doesn't change size
        'hover:bg-[#fdffe3] hover:text-[#0b0f19] hover:shadow-[inset_0_0_0_1px_#0b0f19] disabled:cursor-wait disabled:opacity-60 lg:px-2 lg:py-0.5 lg:text-[11px]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-1',
        className,
      )}
      {...rest}
    />
  );
}

export interface ActionRowProps extends ListRowProps {
  onClick: () => void;
  disabled?: boolean;
}

/** clickable ListRow, ignores `leading` */
export function ActionRow({ title, description, trailing, className, onClick, disabled }: ActionRowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex w-full items-center justify-between gap-3 rounded-[14px] border border-[#dce2eb] bg-white px-[15px] py-3.5 text-left transition',
        // yellow, never grey, like every other hover in the app
        'hover:border-[#0b0f19] hover:bg-[#fdffe3] disabled:cursor-wait disabled:opacity-60',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2',
        className,
      )}
    >
      <span className="min-w-0">
        <span className="font-body block text-[14px] leading-[22px] font-medium text-[#070b19]">{title}</span>
        {description && (
          <span className="font-body mt-0.5 block text-[12px] leading-[20px] text-[#4c5b73]">
            {description}
          </span>
        )}
      </span>
      {trailing}
    </button>
  );
}
