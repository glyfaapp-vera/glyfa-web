import '@/components/ui/motion.css';
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { GOO_CLOSE_MS, GOO_OPTION_STAGGER_MS, GOO_TEXT_DELAY_MS, GooBackdrop } from '@/components/ui/GooeySelect';
import { LANGUAGES, useLanguage } from '@/i18n/language';
import { cn } from '@/lib/cn';

type MenuState = 'closed' | 'open' | 'closing';

/** "EN ⌄" pill in the mobile header. Its menu drips out with the same goo as the dropdowns. */
export function LanguagePicker({ className }: { className?: string }) {
  const { language, setLanguage } = useLanguage();
  const [menu, setMenu] = useState<MenuState>('closed');
  const [menuHeight, setMenuHeight] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const closeTimer = useRef<number | undefined>(undefined);
  const id = useId();
  const menuId = `${id}-menu`;
  const filterId = `${id.replace(/:/g, '')}-goo`;

  const isOpen = menu === 'open';
  const isVisible = menu !== 'closed';

  function open() {
    window.clearTimeout(closeTimer.current);
    setMenu('open');
  }

  function close({ refocus = false } = {}) {
    if (menu !== 'open') return;
    setMenu('closing');
    closeTimer.current = window.setTimeout(() => setMenu('closed'), GOO_CLOSE_MS);
    if (refocus) buttonRef.current?.focus();
  }

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  // Close on a click outside or on Escape.
  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) close();
    }
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') close({ refocus: true });
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
    // close() only acts while open, and this re-subscribes whenever that changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Size the goo to the real menu so the droplets know where the bottom is.
  useLayoutEffect(() => {
    const layer = textLayerRef.current;
    if (!layer || !isVisible) return;
    const observer = new ResizeObserver(([entry]) => setMenuHeight(entry?.contentRect.height ?? 0));
    observer.observe(layer);
    return () => observer.disconnect();
  }, [isVisible]);

  /** Arrow keys move between the languages that can be picked. */
  function moveFocus(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = itemRefs.current.filter((item): item is HTMLButtonElement => Boolean(item && !item.disabled));
    if (!items.length) return;
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    const next = current === -1 ? (step === 1 ? 0 : items.length - 1) : (current + step + items.length) % items.length;
    items[next]?.focus();
  }

  return (
    <div ref={wrapperRef} className={cn('relative', className)}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuId}
        aria-label={`Language: ${language.name}`}
        onClick={() => (isOpen ? close() : open())}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && !isOpen) {
            event.preventDefault();
            open();
            // Wait for the options to exist, then focus the first one.
            requestAnimationFrame(() => itemRefs.current.find((item) => item && !item.disabled)?.focus());
          }
        }}
        className="font-head inline-flex h-[31px] items-center gap-1 rounded-full border-[1.5px] border-[#0b0f19] bg-white/30 px-3 text-[13px] font-semibold text-[#0b0f19] backdrop-blur-sm transition duration-300 hover:bg-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-1"
      >
        {language.short}
        <svg
          aria-hidden="true"
          viewBox="0 0 12 12"
          className={cn('h-3 w-3 transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]', isOpen && 'rotate-180')}
        >
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {isVisible && (
        <div
          className={cn('goo-from-right absolute top-[42px] right-0 z-20 w-[164px]', menu === 'closing' && 'goo-closing')}
          style={{ '--goo-menu-h': `${menuHeight}px` } as CSSProperties}
        >
          {/* Capsule sits under the pill, which is right-aligned with the menu. */}
          <GooBackdrop filterId={filterId} viscosity={8} capsuleLeft="calc(100% - 30px)" />

          <div ref={textLayerRef} className="goo-text relative">
            <ul id={menuId} role="menu" aria-label="Choose a language" className="p-1.5" onKeyDown={moveFocus}>
              {LANGUAGES.map((item, index) => {
                const selected = item.code === language.code;
                return (
                  <li key={item.code} role="none">
                    <button
                      ref={(element) => {
                        itemRefs.current[index] = element;
                      }}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      disabled={!item.available}
                      tabIndex={isOpen ? 0 : -1}
                      onClick={() => {
                        setLanguage(item.code);
                        close({ refocus: true });
                      }}
                      style={{ animationDelay: `${GOO_TEXT_DELAY_MS + index * GOO_OPTION_STAGGER_MS}ms` }}
                      className={cn(
                        'goo-option font-body flex w-full items-center justify-between rounded-[10px] px-3 py-2.5 text-left text-[15px] text-white transition-colors duration-200',
                        'hover:bg-[#eeff00] hover:text-[#0b0f19] focus-visible:bg-[#eeff00] focus-visible:text-[#0b0f19] focus-visible:outline-none',
                        'disabled:cursor-not-allowed disabled:text-white/45 disabled:hover:bg-transparent disabled:hover:text-white/45',
                        selected && 'font-medium',
                      )}
                    >
                      {item.name}
                      {!item.available && <span className="text-[11px] font-medium">Soon</span>}
                      {selected && (
                        <svg aria-hidden="true" viewBox="0 0 12 12" className="h-3 w-3">
                          <path d="M2 6.5 5 9l5-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
