import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

// phones: actions sit at the bottom of the screen, as in the mobile designs.
// desktop: straight under the form. needs a `flex flex-1 flex-col` step root
export function StepActions({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex flex-col gap-3 max-lg:mt-auto max-lg:pt-8 lg:mt-6', className)}>{children}</div>;
}

/** root for a profile step, so StepActions can sink to the bottom on phones */
export const stepRootClass = 'flex flex-1 flex-col';
