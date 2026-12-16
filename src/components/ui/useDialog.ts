import { useEffect, useRef, type DialogHTMLAttributes, type RefObject } from 'react';

/** native <dialog> wiring: open and close with state, Escape and a press on the backdrop close it */
export function useDialog(open: boolean, onClose: () => void) {
  const ref: RefObject<HTMLDialogElement | null> = useRef(null);
  // a drag from the content out onto the backdrop shouldn't close it
  const pressStartedOnBackdrop = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const handlers: DialogHTMLAttributes<HTMLDialogElement> = {
    onCancel: (event) => {
      event.preventDefault();
      onClose();
    },
    onPointerDown: (event) => {
      pressStartedOnBackdrop.current = event.target === event.currentTarget;
    },
    onClick: (event) => {
      const backdrop = event.target === event.currentTarget && pressStartedOnBackdrop.current;
      pressStartedOnBackdrop.current = false;
      if (backdrop) onClose();
    },
  };
  return { ref, ...handlers };
}
