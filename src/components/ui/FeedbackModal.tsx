import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Button } from './Button';

export interface FeedbackModalProps {
  open: boolean;
  title: string;
  description?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  onPrimary?: () => void;
  onSecondary?: () => void;
  onClose: () => void;
  children?: ReactNode;
  className?: string;
}

// Native <dialog> so focus trap, Escape and inert background come for free.
// Scroll lock needs `html:has(dialog[open]) { overflow: hidden; }` in index.css
export function FeedbackModal({
  open,
  title,
  description,
  primaryLabel = 'Continue',
  secondaryLabel,
  onPrimary,
  onSecondary,
  onClose,
  children,
  className,
}: FeedbackModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // so dragging from the content out onto the backdrop doesn't close it
  const pressStartedOnBackdropRef = useRef(false);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        // Escape: parent owns `open`
        event.preventDefault();
        onClose();
      }}
      onPointerDown={(event) => {
        // dialog has no padding, so target === dialog means the backdrop
        pressStartedOnBackdropRef.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        const isBackdropClick =
          event.target === event.currentTarget && pressStartedOnBackdropRef.current;
        pressStartedOnBackdropRef.current = false;
        if (isBackdropClick) onClose();
      }}
      className={cn(
        'm-auto w-[calc(100%-2rem)] max-w-md rounded-[16px] border-2 border-[#0b0f19] bg-white p-0',
        'shadow-[0_6px_0_#0b0f19] backdrop:bg-[#0b0f19]/60 backdrop:backdrop-blur-[2px]',
        className,
      )}
    >
      <div className="p-6">
        <h2 id={titleId} className="font-head text-[19px] font-bold text-[#0b0f19]">
          {title}
        </h2>

        {description && (
          <p
            id={descriptionId}
            className="font-body mt-2 text-[14px] leading-[1.5] text-[#5b6475]"
          >
            {description}
          </p>
        )}

        {children && <div className="mt-4">{children}</div>}

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          {secondaryLabel && (
            <Button variant="outline" onClick={onSecondary ?? onClose}>
              {secondaryLabel}
            </Button>
          )}
          <Button variant="primary" onClick={onPrimary ?? onClose}>
            {primaryLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
