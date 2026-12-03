import type { ComponentProps } from 'react';
import { AdaptiveStepper } from '@/components/ui/AdaptiveStepper';

export function StepperRow(props: ComponentProps<typeof AdaptiveStepper>) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="font-head text-[15px] font-semibold text-[#0b0f19] lg:text-[13px]">{props.label}</span>
      <AdaptiveStepper {...props} />
    </div>
  );
}
