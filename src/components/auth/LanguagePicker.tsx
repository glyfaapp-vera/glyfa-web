import { useEffect, useId, useRef, useState } from 'react';
import { LANGUAGES, useLanguage } from '@/i18n/language';
import { cn } from '@/lib/cn';

/** "EN ⌄" pill in the mobile header, with a small menu of languages. */
export function LanguagePicker({ className }: { className?: string }) {
  const { language, setLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  // Close on a click outside or on Escape.
  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapperRef} className={cn('relative', className)}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Language: ${language.name}`}
        onClick={() => setOpen((value) => !value)}
        className="font-head inline-flex h-[31px] items-center gap-1 rounded-full border-[1.5px] border-[#0b0f19] bg-white/30 px-3 text-[13px] font-semibold text-[#0b0f19] backdrop-blur-sm transition hover:bg-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-1"
      >
        {language.short}
        <svg aria-hidden="true" viewBox="0 0 12 12" className={cn('h-3 w-3 transition', open && 'rotate-180')}>
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <ul
          id={menuId}
          role="menu"
          aria-label="Choose a language"
          className="animate-pop absolute right-0 top-[38px] z-20 w-[150px] rounded-[10px] border border-[#e4e7ec] bg-white py-1.5 shadow-[0_8px_24px_rgba(16,24,40,0.12)]"
        >
          {LANGUAGES.map((item) => (
            <li key={item.code} role="none">
              <button
                type="button"
                role="menuitemradio"
                aria-checked={item.code === language.code}
                disabled={!item.available}
                onClick={() => {
                  setLanguage(item.code);
                  setOpen(false);
                  buttonRef.current?.focus();
                }}
                className={cn(
                  'font-body flex w-full items-center justify-between px-3.5 py-2 text-left text-[15px] text-[#344054] hover:bg-[#f4f5f7]',
                  'disabled:cursor-not-allowed disabled:text-[#98a2b3] disabled:hover:bg-transparent',
                  item.code === language.code && 'font-medium text-[#0b0f19]',
                )}
              >
                {item.name}
                {!item.available && <span className="text-[11px] font-medium">Soon</span>}
                {item.code === language.code && (
                  <svg aria-hidden="true" viewBox="0 0 12 12" className="h-3 w-3 text-[#0e7c86]">
                    <path d="M2 6.5 5 9l5-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
