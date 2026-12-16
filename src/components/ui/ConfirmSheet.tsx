import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useDialog } from './useDialog';

interface ConfirmSheetProps {
  title: string;
  icon: string;
  iconClassName?: string;
  onClose: () => void;
  /** desktop width */
  className?: string;
  children: ReactNode;
}

/** a question before something that matters: a sheet on phones, a centred pop-up on desktop. always open, it's there while it's asked */
export function ConfirmSheet({ title, icon, iconClassName, onClose, className, children }: ConfirmSheetProps) {
  const titleId = useId();
  return (
    <dialog
      {...useDialog(true, onClose)}
      aria-labelledby={titleId}
      className={cn(
        'border-0 bg-white p-0 backdrop:bg-[#0a0d1a]/45 motion-safe:backdrop:animate-backdrop-in',
        'mx-0 mt-auto mb-0 w-full max-w-none rounded-t-[24px] motion-safe:animate-sheet',
        'lg:m-auto lg:w-[460px] lg:rounded-[24px] lg:shadow-[0_16px_40px_rgba(5,13,31,0.22)] motion-safe:lg:animate-dialog-pop',
        className,
      )}
    >
      <div className="flex flex-col px-5 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:items-center lg:p-7 lg:text-center">
        <span aria-hidden="true" className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-[#dce2eb] lg:hidden" />
        <span className={cn('mb-4 hidden h-14 w-14 items-center justify-center rounded-full lg:flex', iconClassName)}>
          <img src={icon} alt="" aria-hidden="true" className="h-[25px] w-[25px]" />
        </span>
        <h2 id={titleId} className="font-head text-[20px] font-semibold leading-[1.5] text-[#070b19] lg:text-[24px]">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}
