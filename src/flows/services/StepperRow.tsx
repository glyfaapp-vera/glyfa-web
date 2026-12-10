import type { ComponentProps } from 'react';
import { AdaptiveStepper } from '@/components/ui/AdaptiveStepper';
import { cn } from '@/lib/cn';

export function StepperRow({ labelClassName, ...props }: ComponentProps<typeof AdaptiveStepper> & { labelClassName?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className={cn('font-head text-[15px] font-semibold text-[#0b0f19] lg:text-[13px]', labelClassName)}>{props.label}</span>
      <AdaptiveStepper {...props} />
    </div>
  );
}
