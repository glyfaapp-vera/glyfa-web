import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { CalendarBooking } from '@/services/availabilityTypes';


interface VisitDialogProps {
  /** null = closed */
  booking: CalendarBooking | null;
  onClose: () => void;
  labelledBy: string;
  className: string;
  children: (booking: CalendarBooking) => ReactNode;
}

// M-14.2's shell: native <dialog> for focus and Escape. a bottom sheet on phones, a side panel on desktop
export function VisitDialog({ booking, onClose, labelledBy, className, children }: VisitDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressStartedOnBackdrop = useRef(false);
  // keep the last visit on screen while it closes
  const [shown, setShown] = useState<CalendarBooking | null>(booking);
  if (booking && booking !== shown) setShown(booking);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (booking && !dialog.open) dialog.showModal();
    if (!booking && dialog.open) dialog.close();
  }, [booking]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onPointerDown={(event) => {
        pressStartedOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        const backdrop = event.target === event.currentTarget && pressStartedOnBackdrop.current;
        pressStartedOnBackdrop.current = false;
        if (backdrop) onClose();
      }}
      className={cn('border-0 bg-white p-0 motion-safe:backdrop:animate-backdrop-in', className)}
    >
      {shown && children(shown)}
    </dialog>
  );
}
