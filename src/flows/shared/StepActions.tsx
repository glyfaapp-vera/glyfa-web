import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

// sinks to the bottom on phones. needs a `flex flex-1 flex-col` step root
export function StepActions({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex flex-col gap-3 max-lg:mt-auto max-lg:pt-8 lg:mt-6', className)}>{children}</div>;
}

export const stepRootClass = 'flex flex-1 flex-col';
