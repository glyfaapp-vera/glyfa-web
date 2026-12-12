import './motion.css';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';

export interface GooeySelectProps {
  label: string;
  options: readonly string[];
  /** field text, typed or picked */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  helperText?: string;
  hasError?: boolean;
  emptyText?: string;
  /** goo filter blur radius, higher = stickier. 6-12 looks right */
  viscosity?: number;
  autoFocus?: boolean;
  /** below lg, open the menu upwards, for fields near the bottom of a sheet */
  openUpOnPhones?: boolean;
  /** false = pick from the list only. the field is a button, so phones don't raise the keyboard */
  searchable?: boolean;
  className?: string;
}

type MenuState = 'closed' | 'open' | 'closing';

export const GOO_CLOSE_MS = 340;
/** wait for the menu to reach full width or the highlights poke out */
export const GOO_TEXT_DELAY_MS = 680;
export const GOO_OPTION_STAGGER_MS = 36;

/** prefix matches first, then substring */
function filterOptions(options: readonly string[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...options];
  const starts = options.filter((option) => option.toLowerCase().startsWith(needle));
  const contains = options.filter(
    (option) => !option.toLowerCase().startsWith(needle) && option.toLowerCase().includes(needle),
  );
  return [...starts, ...contains];
}

// type-to-filter ARIA combobox. the goo shapes get their own filtered layer (GooBackdrop)
// so the option text stays sharp
export function GooeySelect({
  label,
  options,
  value,
  onChange,
  placeholder,
  helperText,
  hasError = false,
  emptyText = 'No match. Pick the closest one.',
  viscosity = 9,
  autoFocus,
  openUpOnPhones = false,
  searchable = true,
  className,
}: GooeySelectProps) {
  const id = useId();
  const inputId = `${id}-input`;
  const labelId = `${id}-label`;
  const listId = `${id}-list`;
  const helperId = `${id}-helper`;
  const filterId = `${id.replace(/:/g, '')}-goo`;

  const [menu, setMenu] = useState<MenuState>('closed');
  // cleared after a pick so reopening shows everything
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [menuHeight, setMenuHeight] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const typeahead = useRef({ text: '', at: 0 });
  const textLayerRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<(HTMLLIElement | null)[]>([]);
  const closeTimer = useRef<number | undefined>(undefined);

  const filtered = useMemo(() => filterOptions(options, query), [options, query]);
  const isOpen = menu === 'open';
  const isVisible = menu !== 'closed';

  function open() {
    window.clearTimeout(closeTimer.current);
    if (menu === 'open') return;
    setMenu('open');
    const selected = filtered.findIndex((option) => option === value);
    setActiveIndex(selected >= 0 ? selected : 0);
  }

  function close() {
    if (menu !== 'open') return;
    setMenu('closing');
    closeTimer.current = window.setTimeout(() => setMenu('closed'), GOO_CLOSE_MS);
  }

  function pick(option: string) {
    onChange(option);
    setQuery('');
    close();
  }

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  // a tapped button doesn't always take focus (Safari), so blur can't be trusted to close the list
  useEffect(() => {
    if (searchable || !isOpen) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) close();
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  });

  /** list-only mode: typing letters jumps to the first option that starts with them */
  function jumpTo(key: string) {
    const now = Date.now();
    const text = (now - typeahead.current.at > 700 ? '' : typeahead.current.text) + key.toLowerCase();
    typeahead.current = { text, at: now };
    const index = filtered.findIndex((option) => option.toLowerCase().startsWith(text));
    if (index < 0) return;
    if (!isOpen) open();
    setActiveIndex(index);
  }

  // droplets need the real menu height
  useLayoutEffect(() => {
    const layer = textLayerRef.current;
    if (!layer || !isVisible) return;
    const observer = new ResizeObserver(([entry]) => setMenuHeight(entry?.contentRect.height ?? 0));
    observer.observe(layer);
    return () => observer.disconnect();
  }, [isVisible]);

  useEffect(() => {
    if (isOpen && activeIndex >= 0) optionRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, isOpen]);

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (!searchable && event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      jumpTo(event.key);
      return;
    }
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (!isOpen) open();
        else setActiveIndex((index) => (filtered.length ? (index + 1) % filtered.length : -1));
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (!isOpen) open();
        else setActiveIndex((index) => (filtered.length ? (index - 1 + filtered.length) % filtered.length : -1));
        break;
      case ' ':
      case 'Enter': {
        if (event.key === ' ' && searchable) break;
        const option = filtered[activeIndex];
        if (!searchable && !isOpen) {
          // the button's own click would toggle it straight back
          event.preventDefault();
          open();
        } else if (isOpen && option) {
          // don't submit the form
          event.preventDefault();
          pick(option);
        }
        break;
      }
      case 'Escape':
        if (isOpen) {
          event.preventDefault();
          close();
        }
        break;
      case 'Tab':
        close();
        break;
      default:
        break;
    }
  }

  const describedBy = helperText ? helperId : undefined;
  const activeOptionId = isOpen && activeIndex >= 0 && filtered[activeIndex] ? `${id}-opt-${activeIndex}` : undefined;

  return (
    <div ref={rootRef} className={cn('relative w-full', className)}>
      <label
        id={labelId}
        htmlFor={inputId}
        className="font-head mb-2 block text-[15px] font-semibold text-[#0b0f19] lg:mb-1.5 lg:text-[13px]"
      >
        {label}
      </label>

      <div className="relative">
        {searchable ? (
          <>
            <input
              ref={inputRef}
              id={inputId}
              role="combobox"
              aria-expanded={isOpen}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={activeOptionId}
              aria-invalid={hasError || undefined}
              aria-describedby={describedBy}
              autoComplete="off"
              autoFocus={autoFocus}
              placeholder={placeholder}
              value={value}
              onChange={(event) => {
                onChange(event.target.value);
                setQuery(event.target.value);
                setActiveIndex(0);
                if (!isOpen) open();
              }}
              onFocus={open}
              onClick={open}
              onBlur={close}
              onKeyDown={handleKeyDown}
              className={cn(
                'font-body h-[52px] w-full rounded-[10px] border bg-white pr-11 pl-3.5 text-[17px] text-[#101828] outline-none transition duration-150 lg:text-[15px]',
                'placeholder:text-[#98a2b3] focus:border-2 focus:border-[#0e7c86] focus:pl-[13px]',
                hasError ? 'border-2 border-[#d92d20] pl-[13px] focus:border-[#d92d20] animate-shake' : 'border-[#1d2939]/60',
              )}
            />
            {/* mouse only, keyboard uses the arrows */}
            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                if (isOpen) close();
                else {
                  inputRef.current?.focus();
                  open();
                }
              }}
              className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#344054] transition hover:bg-[#fdffe3] hover:text-[#0b0f19]"
            >
              <svg viewBox="0 0 12 12" className={cn('h-3.5 w-3.5 transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]', isOpen && 'rotate-180')}>
                <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </>
        ) : (
          <button
            type="button"
            id={inputId}
            role="combobox"
            aria-haspopup="listbox"
            aria-expanded={isOpen}
            aria-controls={listId}
            aria-labelledby={labelId}
            aria-activedescendant={activeOptionId}
            aria-invalid={hasError || undefined}
            aria-describedby={describedBy}
            autoFocus={autoFocus}
            onClick={() => (isOpen ? close() : open())}
            onBlur={close}
            onKeyDown={handleKeyDown}
            className={cn(
              'font-body flex h-[52px] w-full items-center rounded-[10px] border bg-white pr-11 pl-3.5 text-left text-[17px] text-[#101828] outline-none transition duration-150 lg:text-[15px]',
              'focus:border-2 focus:border-[#0e7c86] focus:pl-[13px]',
              hasError
                ? 'border-2 border-[#d92d20] pl-[13px] focus:border-[#d92d20] animate-shake'
                : isOpen
                  ? 'border-2 border-[#0e7c86] pl-[13px]'
                  : 'border-[#1d2939]/60',
            )}
          >
            <span className={cn('truncate', !value && 'text-[#98a2b3]')}>{value || placeholder}</span>
            <span aria-hidden="true" className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-[#344054]">
              <svg viewBox="0 0 12 12" className={cn('h-3.5 w-3.5 transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]', isOpen && 'rotate-180')}>
                <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </button>
        )}

        {isVisible && (
          <div
            className={cn(
              'absolute inset-x-0 top-[calc(100%+8px)] z-30',
              openUpOnPhones && 'goo-up-on-phones max-lg:top-auto max-lg:bottom-[calc(100%+8px)]',
              menu === 'closing' && 'goo-closing',
            )}
            style={{ '--goo-menu-h': `${menuHeight}px` } as CSSProperties}
          >
            <GooBackdrop filterId={filterId} viscosity={viscosity} />

            <div ref={textLayerRef} className="goo-text relative">
              <ul
                id={listId}
                role="listbox"
                aria-label={label}
                className="max-h-[248px] overflow-y-auto overscroll-contain p-1.5 [scrollbar-color:#475467_transparent] [scrollbar-width:thin]"
              >
                {filtered.length === 0 ? (
                  <li role="presentation" className="goo-option font-body px-3 py-2.5 text-[14px] text-white/60" style={{ animationDelay: `${GOO_TEXT_DELAY_MS}ms` }}>
                    {emptyText}
                  </li>
                ) : (
                  filtered.map((option, index) => {
                    const active = index === activeIndex;
                    const selected = option === value;
                    return (
                      <li
                        key={option}
                        id={`${id}-opt-${index}`}
                        ref={(element) => {
                          optionRefs.current[index] = element;
                        }}
                        role="option"
                        aria-selected={selected}
                        // keep focus on the field, otherwise blur closes the menu before the click
                        onMouseDown={(event) => event.preventDefault()}
                        // mousemove not mouseenter, a menu opening under a still cursor shouldn't steal the highlight
                        onMouseMove={() => {
                          if (index !== activeIndex) setActiveIndex(index);
                        }}
                        onClick={() => pick(option)}
                        style={{ animationDelay: `${GOO_TEXT_DELAY_MS + Math.min(index, 8) * GOO_OPTION_STAGGER_MS}ms` }}
                        className={cn(
                          'goo-option font-body flex cursor-pointer items-center justify-between rounded-[10px] px-3 py-2.5 text-[15px] transition-colors duration-200 lg:text-[14px]',
                          active ? 'bg-[#eeff00] text-[#0b0f19]' : 'text-white',
                        )}
                      >
                        <span>{option}</span>
                        {selected && (
                          <svg aria-hidden="true" viewBox="0 0 12 12" className="h-3 w-3">
                            <path d="M2 6.5 5 9l5-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          </div>
        )}
      </div>

      {helperText && (
        <p
          id={helperId}
          className={cn(
            'font-body mt-[7px] text-[12.5px] leading-[1.45] lg:mt-1.5 lg:text-[12px]',
            hasError ? 'text-[#d92d20]' : 'text-[#5b6475]',
          )}
        >
          {helperText}
        </p>
      )}
    </div>
  );
}

interface GooBackdropProps {
  filterId: string;
  viscosity?: number;
  /** CSS left for the capsule, centred by default */
  capsuleLeft?: string;
}

// blur + alpha threshold makes nearby shapes merge. parent sets --goo-menu-h for the droplets
export function GooBackdrop({ filterId, viscosity = 9, capsuleLeft = '50%' }: GooBackdropProps) {
  return (
    <>
      <svg aria-hidden="true" className="absolute h-0 w-0">
        <defs>
          <filter id={filterId} x="-20%" y="-20%" width="140%" height="160%">
            <feGaussianBlur in="SourceGraphic" stdDeviation={viscosity} result="blur" />
            {/* threshold the blurred alpha so overlaps read as one blob */}
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ filter: `url(#${filterId})` }}>
        <span
          className="goo-capsule absolute -top-[14px] h-[22px] w-[64px] rounded-full bg-[#0b0f19]"
          style={{ left: capsuleLeft }}
        />
        <span className="goo-panel absolute inset-0 rounded-[16px] bg-[#0b0f19]" />
        <span
          className="goo-drop absolute top-0 left-[28%] h-[16px] w-[16px] rounded-full bg-[#0b0f19]"
          style={{ '--goo-drop-far': '22px' } as CSSProperties}
        />
        <span
          className="goo-drop absolute top-0 left-[66%] h-[12px] w-[12px] rounded-full bg-[#0b0f19]"
          style={{ '--goo-drop-far': '14px', animationDelay: '360ms' } as CSSProperties}
        />
      </div>
    </>
  );
}
