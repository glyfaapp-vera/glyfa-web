import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Tones match the auth designs:
 *  info    – cyan    ("Sent on WhatsApp", "Not you?")
 *  notice  – cream   ("We texted you the code", "That code has expired")
 *  success – green   ("Approved")
 *  error   – red     ("Too many wrong tries", "Recovery was not approved")
 */
export type CalloutTone = 'info' | 'notice' | 'success' | 'error';

export interface CalloutProps {
  tone?: CalloutTone;
  title?: string;
  /**
   * Set to true when the callout appears in response to an action
   * so screen readers announce it. Leave false for static callouts.
   */
  live?: boolean;
  children: ReactNode;
  className?: string;
}

const toneClasses: Record<CalloutTone, string> = {
  // Mobile uses the brighter glowing cyan from the HTML mockup.
  info: 'border-[#00a0af]/25 bg-[#00f0ff] shadow-[0_4px_14px_rgba(0,220,235,0.45)] lg:border-[#22d3ee]/60 lg:bg-[#67e8f9] lg:shadow-none',
  notice: 'border-[#1d2939]/70 bg-[#fefde8]',
  success: 'border-[#32d583]/60 bg-[#f0fdf6]',
  error: 'border-[#fda29b] bg-[#fef3f2]',
};

const titleToneClasses: Record<CalloutTone, string> = {
  info: 'text-[#0b0f19]',
  notice: 'text-[#0b0f19]',
  success: 'text-[#027a48]',
  error: 'text-[#d92d20]',
};

export function Callout({ tone = 'info', title, live = false, children, className }: CalloutProps) {
  const role = live ? (tone === 'error' ? 'alert' : 'status') : undefined;

  return (
    <div
      role={role}
      className={cn('rounded-[12px] border px-[15px] py-[11px] text-[15px] leading-[1.5] lg:px-3.5 lg:py-3 lg:text-[13px]', toneClasses[tone], className)}
    >
      {title && (
        <p className={cn('font-body font-medium', titleToneClasses[tone])}>{title}</p>
      )}
      <div className="font-body mt-0.5 text-[#101828]">{children}</div>
    </div>
  );
}
