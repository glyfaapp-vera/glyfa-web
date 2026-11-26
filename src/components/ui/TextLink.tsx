import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

/** Teal text-only action, e.g. "Can't get the code?" or "Send again in 0:45". */
export function TextLink({
  className,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={cn(
        'font-head mx-auto block rounded text-[15px] font-semibold text-[#0e7c86] transition lg:text-[13px]',
        'hover:underline underline-offset-2 disabled:cursor-default disabled:no-underline',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0e7c86] focus-visible:ring-offset-2',
        className,
      )}
      {...rest}
    />
  );
}
