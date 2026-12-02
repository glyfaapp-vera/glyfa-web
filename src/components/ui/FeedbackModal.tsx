import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Button } from './Button';
import { TextLink } from './TextLink';

export interface FeedbackModalProps {
  open: boolean;
  title: string;
  description?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  /** e.g. until the form inside is valid */
  primaryDisabled?: boolean;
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
  primaryDisabled = false,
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
        'bg-white p-0 backdrop:bg-[#0b0f19]/60 backdrop:backdrop-blur-[2px] motion-safe:backdrop:animate-backdrop-in',
        // phones: sheet from the bottom edge, as in the mobile designs
        'mx-0 mt-auto mb-0 w-full max-w-none rounded-t-[24px] border-0 motion-safe:animate-sheet',
        // desktop: centred card
        'lg:m-auto lg:w-[calc(100%-2rem)] lg:max-w-md lg:rounded-[16px] lg:border-2 lg:border-[#0b0f19] lg:shadow-[0_6px_0_#0b0f19] lg:origin-bottom motion-safe:lg:animate-dialog-pop',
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

        {/* design: full-width primary, Cancel as a text link underneath */}
        <div className="mt-6 flex flex-col gap-4">
          <Button variant="primary" fullWidth disabled={primaryDisabled} onClick={onPrimary ?? onClose}>
            {primaryLabel}
          </Button>
          {secondaryLabel && <TextLink onClick={onSecondary ?? onClose}>{secondaryLabel}</TextLink>}
        </div>
      </div>
    </dialog>
  );
}
