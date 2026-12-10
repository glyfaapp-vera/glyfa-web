import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

// Sprint 2 pages inside the app (Team, a staff member's services, their sign-in) put the content in
// a 720px white card on desktop and run it flat on phones
export function PageCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col lg:rounded-[24px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-8', className)}>{children}</div>
  );
}

/** the column the card sits in, heading included */
export const pageColumnClass = 'flex flex-col lg:max-w-[720px]';
