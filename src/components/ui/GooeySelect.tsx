import './motion.css';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';

export interface GooeySelectProps {
  label: string;
  options: readonly string[];
  /** Text in the field: what was typed, or the picked option. */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  helperText?: string;
  hasError?: boolean;
  /** Shown in the menu when typing matches nothing. */
  emptyText?: string;
  /**
   * How far the goo blends, as the blur radius of the SVG filter. Higher = thicker,
   * stickier drips; lower = tighter shapes. 6–12 looks best.
   */
  viscosity?: number;
  autoFocus?: boolean;
  className?: string;
}

type MenuState = 'closed' | 'open' | 'closing';

export const GOO_CLOSE_MS = 340;
/** Options appear once the goo menu has reached full width, so highlights never poke out. */
export const GOO_TEXT_DELAY_MS = 680;
/** Gap between each option fading in. */
export const GOO_OPTION_STAGGER_MS = 36;

/** Options that start with the query first, then ones that contain it. */
function filterOptions(options: readonly string[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...options];
  const starts = options.filter((option) => option.toLowerCase().startsWith(needle));
  const contains = options.filter(
    (option) => !option.toLowerCase().startsWith(needle) && option.toLowerCase().includes(needle),
  );
  return [...starts, ...contains];
}

/**
 * Type-to-filter dropdown whose menu drips out of the field with a liquid "goo" effect.
 *
 * How the goo works: the dark shapes (a capsule, the menu panel and two droplets) sit in
 * a background layer with an SVG filter that blurs them and then sharpens the alpha, so
 * nearby shapes melt together like liquid. The option text sits in a separate layer on
 * top, so it stays crisp. Follows the ARIA combobox pattern for keyboard and screen readers.
 */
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
  className,
}: GooeySelectProps) {
  const id = useId();
  const inputId = `${id}-input`;
  const listId = `${id}-list`;
  const helperId = `${id}-helper`;
  const filterId = `${id.replace(/:/g, '')}-goo`;

  const [menu, setMenu] = useState<MenuState>('closed');
  // Filter text. Cleared after picking, so reopening shows every option.
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [menuHeight, setMenuHeight] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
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

  // Size the goo layer to the real menu so the droplets know where the bottom is.
  useLayoutEffect(() => {
    const layer = textLayerRef.current;
    if (!layer || !isVisible) return;
    const observer = new ResizeObserver(([entry]) => setMenuHeight(entry?.contentRect.height ?? 0));
    observer.observe(layer);
    return () => observer.disconnect();
  }, [isVisible]);

  // Keep the highlighted option in view while using the arrow keys.
  useEffect(() => {
    if (isOpen && activeIndex >= 0) optionRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, isOpen]);

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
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
      case 'Enter': {
        const option = filtered[activeIndex];
        if (isOpen && option) {
          // Pick the option instead of submitting the form.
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
    <div className={cn('relative w-full', className)}>
      <label
        htmlFor={inputId}
        className="font-head mb-2 block text-[15px] font-semibold text-[#0b0f19] lg:mb-1.5 lg:text-[13px]"
      >
        {label}
      </label>

      <div className="relative">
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
        {/* Chevron: mouse shortcut to open/close. Keyboard users use the arrow keys. */}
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
          className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#344054] transition hover:bg-[#f2f4f7]"
        >
          <svg viewBox="0 0 12 12" className={cn('h-3.5 w-3.5 transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]', isOpen && 'rotate-180')}>
            <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        {isVisible && (
          <div
            className={cn('absolute inset-x-0 top-[calc(100%+8px)] z-30', menu === 'closing' && 'goo-closing')}
            style={{ '--goo-menu-h': `${menuHeight}px` } as CSSProperties}
          >
            <GooBackdrop filterId={filterId} viscosity={viscosity} />

            {/* Text layer: real options, crisp, on top of the goo. */}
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
                        // Keep focus in the field so the menu doesn't close before the click lands.
                        onMouseDown={(event) => event.preventDefault()}
                        // Move, not enter: a menu opening under a resting pointer shouldn't steal the highlight.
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
  /** Where the capsule squeezes out, across the menu's width. Centre by default. */
  capsuleLeft?: string;
}

/**
 * The dark liquid shapes behind a goo menu: a capsule, the panel and two droplets,
 * blended by an SVG filter that blurs them and then sharpens the alpha, so nearby
 * shapes melt together. Purely decorative; the real options sit in a layer on top.
 * The parent sets `--goo-menu-h` so the droplets know where the bottom is.
 */
export function GooBackdrop({ filterId, viscosity = 9, capsuleLeft = '50%' }: GooBackdropProps) {
  return (
    <>
      <svg aria-hidden="true" className="absolute h-0 w-0">
        <defs>
          <filter id={filterId} x="-20%" y="-20%" width="140%" height="160%">
            <feGaussianBlur in="SourceGraphic" stdDeviation={viscosity} result="blur" />
            {/* Push the blurred alpha to near on/off, so blurry overlaps become one liquid shape. */}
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
