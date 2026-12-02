import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/lib/cn';

export interface GooeyNavItem {
  key: string;
  label: string;
  to: string;
  icon: ReactNode;
}

interface GooeyNavProps {
  items: readonly GooeyNavItem[];
  activeKey: string;
  /** horizontal: floating bar on phones, inactive items are icon only. vertical: desktop sidebar */
  orientation: 'horizontal' | 'vertical';
  label: string;
  className?: string;
}

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The active item sits on one yellow pill. When it changes, the pill's front edge races to the new
 * item and its back edge follows a moment later, so the same pill stretches across and then
 * settles with a small bounce. It never splits into two. On hover (mouse) or keyboard focus, a
 * yellow droplet flows out of the pill to sit behind the item's icon and drains back when you
 * leave; the goo filter makes the two read as one liquid. Labels and icons sit in a sharp layer
 * above the filter.
 */

/** front edge: quick and smooth */
const FRONT = '240ms cubic-bezier(0.25, 0.8, 0.3, 1)';
/** back edge: catches up with a gentle overshoot */
const BACK = '460ms cubic-bezier(0.3, 1.2, 0.5, 1) 40ms';
/** the other axis, e.g. width changes when a label appears */
const CROSS = '300ms cubic-bezier(0.25, 0.8, 0.3, 1)';

/** WebKit's SVG filter repaint leaves trails on moving shapes. iOS Chrome is WebKit too (CriOS) */
const GOO_SUPPORTED =
  typeof navigator === 'undefined' ||
  !(/AppleWebKit/.test(navigator.userAgent) && !/Chrome\/|Chromium|Edg\/|OPR\//.test(navigator.userAgent));

/** hover droplet diameter, px */
const DROP = 30;
export function GooeyNav({ items, activeKey, orientation, label, className }: GooeyNavProps) {
  const filterId = `goo-nav-${useId().replace(/:/g, '')}`;
  const listRef = useRef<HTMLUListElement>(null);
  const itemRefs = useRef(new Map<string, HTMLAnchorElement>());
  const [pill, setPill] = useState<{ rect: Rect; listWidth: number; listHeight: number; forward: boolean } | null>(
    null,
  );
  const rect = pill?.rect ?? null;
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const [hoverRect, setHoverRect] = useState<Rect | null>(null);
  // no slide on the first measurement, only between items
  const [animate, setAnimate] = useState(false);
  const horizontal = orientation === 'horizontal';

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const element = itemRefs.current.get(activeKey);
      if (!element) {
        setPill(null);
        return;
      }
      const next = rectWithin(element, list);
      setPill((previous) => ({
        rect: next,
        listWidth: list.clientWidth,
        listHeight: list.clientHeight,
        // which edge leads: right/bottom when moving forward, left/top when moving back
        forward: previous ? (horizontal ? next.x >= previous.rect.x : next.y >= previous.rect.y) : true,
      }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [activeKey, items, horizontal]);

  useLayoutEffect(() => {
    if (!rect || animate) return;
    const frame = requestAnimationFrame(() => setAnimate(true));
    return () => cancelAnimationFrame(frame);
  }, [rect, animate]);

  // droplet sits behind the icon: left side of a sidebar row, centre of an icon-only tab
  function dropletFor(key: string): Rect | null {
    const element = itemRefs.current.get(key);
    const list = listRef.current;
    if (!element || !list) return null;
    const box = rectWithin(element, list);
    const iconCentreX = horizontal && key !== activeKey ? box.x + box.width / 2 : box.x + (horizontal ? 14 : 12) + 10;
    return {
      x: iconCentreX - DROP / 2,
      y: box.y + (box.height - DROP) / 2,
      width: DROP,
      height: DROP,
    };
  }

  useLayoutEffect(() => {
    // with no hover the droplet rests inside the active pill, where it's hidden
    setHoverRect(dropletFor(hoverKey ?? activeKey));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoverKey, activeKey, rect]);

  // positioned by all four edges, so each edge can move at its own speed
  const pillStyle: CSSProperties = pill
    ? {
        left: pill.rect.x,
        top: pill.rect.y,
        right: pill.listWidth - (pill.rect.x + pill.rect.width),
        bottom: pill.listHeight - (pill.rect.y + pill.rect.height),
        transition: animate ? pillTransition(horizontal, pill.forward) : 'none',
      }
    : { opacity: 0 };
  const dropletStyle = hoverRect
    ? { left: hoverRect.x, top: hoverRect.y, width: hoverRect.width, height: hoverRect.height }
    : { opacity: 0 };

  return (
    <nav aria-label={label} className={className}>
      <ul
        ref={listRef}
        onPointerLeave={() => setHoverKey(null)} className={cn('relative flex', horizontal ? 'items-center justify-between gap-1' : 'flex-col gap-1')}>
        {/* goo layer: decorative, under the items */}
        <li aria-hidden="true" className="pointer-events-none absolute inset-0 list-none">
          <svg className="absolute h-0 w-0">
            <defs>
              <filter id={filterId} x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
                <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" result="goo" />
                <feComposite in="SourceGraphic" in2="goo" operator="atop" />
              </filter>
            </defs>
          </svg>
          {/* Safari (and every browser on iPhone) leaves streaks behind moving shapes under an SVG
              filter, so the goo is skipped there. The pill doesn't need it, it's one element; only
              the droplet's liquid bridge is lost */}
          <div className="absolute inset-0" style={GOO_SUPPORTED ? { filter: `url(#${filterId})` } : undefined}>
            {/* the active pill: one body that stretches to the new item and settles */}
            <span className="absolute rounded-full bg-[#eeff00] motion-reduce:transition-none!" style={pillStyle} />
            {/* hover droplet: same yellow, wobbles a little as it lands */}
            <span
              className={cn(
                'absolute rounded-full bg-[#eeff00] motion-reduce:hidden',
                animate && 'transition-[left,top,width,height] duration-[520ms] ease-[cubic-bezier(0.34,1.45,0.55,1)]',
              )}
              style={dropletStyle}
            />
          </div>
        </li>

        {items.map((item) => {
          const active = item.key === activeKey;
          return (
            <li key={item.key} className="relative">
              <Link
                ref={(element) => {
                  if (element) itemRefs.current.set(item.key, element);
                  else itemRefs.current.delete(item.key);
                }}
                to={item.to}
                // mouse only: touch taps would leave the droplet stuck on the tapped item
                onPointerEnter={(event) => {
                  if (event.pointerType === 'mouse') setHoverKey(item.key);
                }}
                onFocus={(event) => {
                  if (event.currentTarget.matches(':focus-visible')) setHoverKey(item.key);
                }}
                onBlur={() => setHoverKey(null)}
                aria-current={active ? 'page' : undefined}
                aria-label={horizontal && !active ? item.label : undefined}
                className={cn(
                  'font-head flex items-center gap-2 rounded-full text-[#344054] transition-[background-color,transform,box-shadow] duration-200 active:scale-95',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2',
                  horizontal ? 'h-10' : 'h-9 px-3 text-[13px]',
                  horizontal && (active ? 'px-3.5 text-[13px]' : 'w-10 justify-center'),
                  active ? 'font-semibold text-[#0b0f19]' : 'hover:text-[#0b0f19]',
                )}
              >
                {item.icon}
                {(!horizontal || active) && <span className={cn(horizontal && 'animate-step')}>{item.label}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function pillTransition(horizontal: boolean, forward: boolean): string {
  const [start, end] = horizontal ? ['left', 'right'] : ['top', 'bottom'];
  const [crossStart, crossEnd] = horizontal ? ['top', 'bottom'] : ['left', 'right'];
  const lead = forward ? end : start;
  const trail = forward ? start : end;
  return `${lead} ${FRONT}, ${trail} ${BACK}, ${crossStart} ${CROSS}, ${crossEnd} ${CROSS}`;
}

/**
 * Position of an item relative to the list. Not offsetLeft/offsetTop: each item sits in its own
 * positioned <li>, so those are always 0.
 */
function rectWithin(element: HTMLElement, list: HTMLElement): Rect {
  const item = element.getBoundingClientRect();
  const box = list.getBoundingClientRect();
  return { x: item.left - box.left, y: item.top - box.top, width: item.width, height: item.height };
}
