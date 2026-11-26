import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type CalloutTone = 'info' | 'success' | 'warning' | 'error';

export interface CalloutProps {
  tone?: CalloutTone;
  title?: string;
  /**
   * Set to true when the callout appears in response to an action
   * (e.g. "Code sent", "Wrong password") so screen readers announce it.
   * Leave false for callouts that are always on the page.
   */
  live?: boolean;
  children: ReactNode;
  className?: string;
}

const toneClasses: Record<CalloutTone, string> = {
  info: 'border-[#0e7c86]/30 bg-[#f0fdfa]',
  success: 'border-[#12b76a]/40 bg-[#ecfdf3]',
  warning: 'border-[#f79009]/40 bg-[#fffaeb]',
  error: 'border-[#d92d20]/40 bg-[#fef3f2]',
};

const titleToneClasses: Record<CalloutTone, string> = {
  info: 'text-[#0e7c86]',
  success: 'text-[#027a48]',
  warning: 'text-[#b54708]',
  error: 'text-[#b42318]',
};

export function Callout({
  tone = 'info',
  title,
  live = false,
  children,
  className,
}: CalloutProps) {
  const role = live ? (tone === 'error' ? 'alert' : 'status') : undefined;

  return (
    <div
      role={role}
      className={cn(
        'rounded-[10px] border px-4 py-3 text-[13.5px] leading-[1.5]',
        toneClasses[tone],
        className,
      )}
    >
      {title && (
        <p className={cn('font-head mb-1 text-[13.5px] font-semibold', titleToneClasses[tone])}>
          {title}
        </p>
      )}
      <div className="font-body text-[#344054]">{children}</div>
    </div>
  );
}