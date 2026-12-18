import { useEffect, useRef } from 'react';
import { cn } from '@/lib/cn';

export interface PopMenuItem<K extends string> {
  key: K;
  icon: string;
  label: string;
  danger?: boolean;
  /** a line above it */
  divider?: boolean;
}

/** the ⋯ menu, beside its button (which sits in a `relative` box). Escape or a press outside closes it */
export function PopMenu<K extends string>({ label, items, onPick, onClose, className }: { label: string; items: readonly PopMenuItem<K>[]; onPick: (key: K) => void; onClose: () => void; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const menu = ref.current;
    menu?.querySelector<HTMLButtonElement>('button')?.focus();
    const away = (event: PointerEvent) => !menu?.contains(event.target as Node) && onClose();
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      const buttons = [...(menu?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(at + (event.key === 'ArrowDown' ? 1 : buttons.length - 1)) % buttons.length]?.focus();
    };
    // the press that opened it is still going
    const timer = window.setTimeout(() => document.addEventListener('pointerdown', away));
    document.addEventListener('keydown', key);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
    };
  }, [onClose]);

  return (
    <div ref={ref} role="menu" aria-label={label} className={cn('absolute top-full right-0 z-30 mt-1 w-[232px] rounded-[18px] border border-[#e2e4e9] bg-white p-1.5 shadow-[0_12px_32px_rgba(5,13,31,0.14)] motion-safe:animate-dialog-pop', className)}>
      {items.map((item) => (
        <div key={item.key}>
          {item.divider && <hr className="mx-px my-1 border-[#e2e4e9]" />}
          <button
            type="button"
            role="menuitem"
            onClick={() => onPick(item.key)}
            className="font-body flex h-[42px] w-full items-center gap-3 rounded-[12px] px-3 text-left text-[14px] font-medium transition-colors hover:bg-[#f4f6fa] focus-visible:bg-[#f4f6fa] focus-visible:outline-none"
          >
            <img src={item.icon} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
            <span className={item.danger ? 'text-[#bf2626]' : 'text-[#070b19]'}>{item.label}</span>
          </button>
        </div>
      ))}
    </div>
  );
}
