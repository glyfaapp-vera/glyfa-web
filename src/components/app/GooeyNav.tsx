import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { Link, useNavigate } from 'react-router';
import { cn } from '@/lib/cn';
import { GOO_SUPPORTED } from '@/lib/goo';

export interface GooeyNavItem {
  key: string;
  label: string;
  to: string;
  icon: ReactNode;
}

interface GooeyNavProps {
  items: readonly GooeyNavItem[];
  activeKey: string;
  /** horizontal is the phone bar (inactive items icon only), vertical the sidebar */
  orientation: 'horizontal' | 'vertical';
  label: string;
  /** sidebar only: icons alone, labels folded away */
  collapsed?: boolean;
  className?: string;
}

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

// the active pill stretches to the new item, leading edge first, then settles.
// the phone bar also does press-and-drag: a bubble follows the finger, release opens the item

/** front edge: quick and smooth */
const FRONT = '240ms cubic-bezier(0.25, 0.8, 0.3, 1)';
/** back edge: catches up with a gentle overshoot */
const BACK = '460ms cubic-bezier(0.3, 1.2, 0.5, 1) 40ms';
/** the other axis, for when a label changes the width */
const CROSS = '300ms cubic-bezier(0.25, 0.8, 0.3, 1)';

/** hover droplet diameter, px */
const DROP = 30;

/** finger movement before a press becomes a drag, px */
const DRAG_SLOP = 6;
/** bubble width while dragging, px */
const BUBBLE_WIDTH = 50;
/** how far the bubble pokes out above and below the bar while dragging, px */
const BUBBLE_LIFT = 3;
/** most the bubble stretches behind a fast finger, px */
const MAX_STRETCH = 30;
/** release this far above or below the bar to cancel, px */
const CANCEL_DISTANCE = 56;
/** fraction of the gap to the finger the bubble closes each frame */
const FOLLOW = 0.45;

interface DragTrack {
  pointerId: number;
  startX: number;
  active: boolean;
  /** finger and bubble centre, within the list */
  targetX: number;
  bubbleX: number;
  key: string | null;
  frame: number;
  reduceMotion: boolean;
  /** item positions at drag start, the layout doesn't change mid-drag */
  slots: { key: string; x: number; width: number }[];
  box: { left: number; top: number; width: number; height: number };
}
export function GooeyNav({ items, activeKey, orientation, label, collapsed = false, className }: GooeyNavProps) {
  const filterId = `goo-nav-${useId().replace(/:/g, '')}`;
  const listRef = useRef<HTMLUListElement>(null);
  const itemRefs = useRef(new Map<string, HTMLAnchorElement>());
  const [pill, setPill] = useState<{
    rect: Rect;
    listWidth: number;
    listHeight: number;
    forward: boolean;
    /** place it without animating (where a drag let go), the next move animates */
    jump?: boolean;
  } | null>(null);
  const rect = pill?.rect ?? null;
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const [hoverRect, setHoverRect] = useState<Rect | null>(null);
  // no slide on the first measurement, only between items
  const [animate, setAnimate] = useState(false);
  const horizontal = orientation === 'horizontal';
  const navigate = useNavigate();
  // the drag sets the bubble's transform directly in rAF, so React only re-renders when the
  // item under the finger changes. state updates per frame stutter on Safari
  const dragRef = useRef<DragTrack | null>(null);
  const bubbleRef = useRef<HTMLSpanElement>(null);
  const [dragging, setDragging] = useState(false);
  /** the icon that swells under the bubble */
  const [lensKey, setLensKey] = useState<string | null>(null);
  /** set on a drag release so the link under the finger doesn't also get the click */
  const swallowClick = useRef(false);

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
        // the sidebar folding resizes the list every frame, so the pill sticks to the item
        jump: resizing,
      }));
    };
    let resizing = false;
    measure();
    resizing = true;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [activeKey, items, horizontal]);

  useEffect(
    () => () => {
      const track = dragRef.current;
      if (track) cancelAnimationFrame(track.frame);
    },
    [],
  );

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

  function handlePointerDown(event: ReactPointerEvent<HTMLUListElement>) {
    const list = listRef.current;
    if (!horizontal || !list || !pill || event.button > 0 || !event.isPrimary) return;
    const box = list.getBoundingClientRect();
    const startX = event.clientX - box.left;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      active: false,
      targetX: startX,
      bubbleX: pill.rect.x + pill.rect.width / 2,
      key: null,
      frame: 0,
      reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      slots: items.flatMap((item) => {
        const element = itemRefs.current.get(item.key);
        if (!element) return [];
        const slot = rectWithin(element, list);
        return [{ key: item.key, x: slot.x, width: slot.width }];
      }),
      box: { left: box.left, top: box.top, width: box.width, height: box.height },
    };
  }

  /** one frame: ease the bubble towards the finger, stretched by how far behind it is */
  function step() {
    const track = dragRef.current;
    const bubble = bubbleRef.current;
    if (!track || !bubble) return;
    const gap = track.targetX - track.bubbleX;
    track.bubbleX = track.reduceMotion ? track.targetX : track.bubbleX + gap * FOLLOW;
    const stretch = track.reduceMotion ? 0 : Math.min(MAX_STRETCH, Math.abs(gap) * 0.9);
    // the stretch trails behind the direction of travel
    const centre = track.bubbleX - (Math.sign(gap) * stretch) / 2;
    const half = (BUBBLE_WIDTH + stretch) / 2;
    const clamped = Math.max(half - BUBBLE_LIFT, Math.min(track.box.width + BUBBLE_LIFT - half, centre));
    bubble.style.transform = `translate3d(${clamped - BUBBLE_WIDTH / 2}px, 0, 0) scaleX(${(BUBBLE_WIDTH + stretch) / BUBBLE_WIDTH})`;
    if (track.active) track.frame = requestAnimationFrame(step);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLUListElement>) {
    const track = dragRef.current;
    const list = listRef.current;
    if (!track || !list || event.pointerId !== track.pointerId) return;
    if (!track.active) {
      if (Math.abs(event.clientX - track.startX) < DRAG_SLOP) return;
      track.active = true;
      setHoverKey(null);
      setDragging(true);
      list.setPointerCapture(event.pointerId);
      // place it on the active pill before it shows, so the first frame doesn't flash elsewhere
      step();
      track.frame = requestAnimationFrame(step);
    }

    track.targetX = event.clientX - track.box.left;
    const offBar =
      event.clientY < track.box.top - CANCEL_DISTANCE || event.clientY > track.box.top + track.box.height + CANCEL_DISTANCE;
    const key = offBar ? null : slotAt(track.slots, track.targetX);
    if (key !== track.key) {
      if (key) navigator.vibrate?.(8);
      track.key = key;
      setLensKey(key);
    }
  }

  function handlePointerEnd(event: ReactPointerEvent<HTMLUListElement>, cancelled: boolean) {
    const track = dragRef.current;
    if (!track || event.pointerId !== track.pointerId) return;
    dragRef.current = null;
    cancelAnimationFrame(track.frame);
    if (!track.active) return; // a tap: the link handles it

    swallowClick.current = true;
    window.setTimeout(() => {
      swallowClick.current = false;
    }, 0);

    // the pill takes over exactly where the bubble let go, then animates from there
    const letGo: Rect = {
      x: track.bubbleX - BUBBLE_WIDTH / 2,
      y: -BUBBLE_LIFT,
      width: BUBBLE_WIDTH,
      height: track.box.height + BUBBLE_LIFT * 2,
    };
    setPill((previous) => (previous ? { ...previous, rect: letGo, jump: true } : previous));
    setDragging(false);
    setLensKey(null);

    const target = cancelled ? null : items.find((item) => item.key === track.key);
    // two frames so the jump is painted before the pill starts moving
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (target && target.key !== activeKey) {
          navigate(target.to);
          return;
        }
        // cancelled or same item: back to the active one
        const list = listRef.current;
        const element = itemRefs.current.get(activeKey);
        if (!list || !element) return;
        const home = rectWithin(element, list);
        setPill((previous) =>
          previous ? { ...previous, rect: home, forward: home.x >= previous.rect.x, jump: false } : previous,
        );
      }),
    );
  }

  // positioned by all four edges, so each edge can move at its own speed
  const pillStyle: CSSProperties = pill
    ? {
        left: pill.rect.x,
        top: pill.rect.y,
        right: pill.listWidth - (pill.rect.x + pill.rect.width),
        bottom: pill.listHeight - (pill.rect.y + pill.rect.height),
        transition: animate && !pill.jump ? pillTransition(horizontal, pill.forward) : 'none',
        // the bubble stands in for it while dragging
        opacity: dragging ? 0 : 1,
      }
    : { opacity: 0 };
  // hidden while dragging, or it would show as a dot on the item the bubble left
  // the sidebar pill is pale, so the resting droplet would show through it
  const dropletStyle = hoverRect && !dragging
    ? { left: hoverRect.x, top: hoverRect.y, width: hoverRect.width, height: hoverRect.height, opacity: !horizontal && !hoverKey ? 0 : 1 }
    : { opacity: 0 };

  return (
    <nav aria-label={label} className={className}>
      <ul
        ref={listRef}
        onPointerLeave={() => setHoverKey(null)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => handlePointerEnd(event, false)}
        onPointerCancel={(event) => handlePointerEnd(event, true)}
        onClickCapture={(event) => {
          if (!swallowClick.current) return;
          event.preventDefault();
          event.stopPropagation();
        }}
        className={cn(
          'relative flex',
          horizontal
            ? // no scroll, text selection or iOS link preview while touching the bar
              'touch-none items-center justify-between gap-1 select-none [-webkit-touch-callout:none] [-webkit-tap-highlight-color:transparent]'
            : 'flex-col gap-1',
        )}
      >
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
          {/* WebKit leaves streaks behind moving shapes under an SVG filter, so no goo there */}
          <div className="absolute inset-0" style={GOO_SUPPORTED ? { filter: `url(#${filterId})` } : undefined}>
            <span
              className={cn(
                'absolute motion-reduce:transition-none!',
                horizontal
                  ? 'rounded-full bg-[#eeff00] shadow-[0_0_0_4px_#f8ffa6]'
                  : 'rounded-[12px] border-[1.5px] border-r-[5px] border-[#eeff00] bg-[#fdffe3]',
              )}
              style={pillStyle}
            />
            <span
              className={cn(
                'absolute rounded-full motion-reduce:hidden',
                horizontal ? 'bg-[#eeff00]' : 'bg-[#f6ff9e]',
                animate && 'transition-[left,top,width,height,opacity] duration-[520ms] ease-[cubic-bezier(0.34,1.45,0.55,1)]',
              )}
              style={dropletStyle}
            />
          </div>
          {/* outside the goo filter so the filter isn't redrawn every frame */}
          {horizontal && (
            <span
              ref={bubbleRef}
              className={cn(
                'absolute left-0 rounded-full bg-[#eeff00] will-change-transform',
                'shadow-[0_0_0_4px_#f8ffa6,0_6px_18px_rgba(196,214,0,0.55),inset_0_1px_0_rgba(255,255,255,0.7)]',
                dragging ? 'opacity-100' : 'opacity-0',
              )}
              style={{ top: -BUBBLE_LIFT, bottom: -BUBBLE_LIFT, width: BUBBLE_WIDTH }}
            />
          )}
        </li>

        {items.map((item, index) => {
          const active = item.key === activeKey;
          return (
            <li key={item.key} className="relative">
              <Link
                ref={(element) => {
                  if (element) itemRefs.current.set(item.key, element);
                  else itemRefs.current.delete(item.key);
                }}
                to={item.to}
                // a mouse drag along the bar would otherwise start the browser's own link drag
                draggable={false}
                // mouse only: touch taps would leave the droplet stuck on the tapped item
                onPointerEnter={(event) => {
                  if (event.pointerType === 'mouse') setHoverKey(item.key);
                }}
                onFocus={(event) => {
                  if (event.currentTarget.matches(':focus-visible')) setHoverKey(item.key);
                }}
                onBlur={() => setHoverKey(null)}
                aria-current={active ? 'page' : undefined}
                aria-label={(horizontal && !active) || collapsed ? item.label : undefined}
                title={collapsed ? item.label : undefined}
                className={cn(
                  'font-head flex items-center text-[#344054] transition-[background-color,transform,box-shadow] duration-200 active:scale-95',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2',
                  horizontal ? 'h-10 gap-2 rounded-full' : 'h-9 rounded-[10px] px-3 text-[13px]',
                  horizontal && (active ? 'px-3.5 text-[13px]' : 'w-10 justify-center'),
                  active ? 'font-semibold text-[#0b0f19]' : 'hover:text-[#0b0f19]',
                )}
              >
                <span
                  className={cn(
                    'inline-flex transition-transform duration-200 ease-[cubic-bezier(0.3,1.5,0.5,1)] motion-reduce:transition-none',
                    lensKey === item.key && 'scale-[1.22] motion-reduce:scale-100',
                  )}
                >
                  {item.icon}
                </span>
                {horizontal
                  ? active && <span className="animate-step">{item.label}</span>
                  : <NavLabel collapsed={collapsed} index={index}>{item.label}</NavLabel>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** sidebar label that folds away, one after another on the way back */
export function NavLabel({ collapsed, index, children }: { collapsed: boolean; index: number; children: ReactNode }) {
  return (
    <span
      aria-hidden={collapsed || undefined}
      className={cn(
        'overflow-hidden whitespace-nowrap transition-[max-width,opacity,translate,margin] motion-reduce:transition-none',
        collapsed
          ? 'ml-0 max-w-0 -translate-x-1 opacity-0 duration-200 ease-out'
          : 'ml-2 max-w-[140px] translate-x-0 opacity-100 duration-[380ms] ease-[cubic-bezier(0.3,1.2,0.5,1)]',
      )}
      style={{ transitionDelay: collapsed ? '0ms' : `${90 + index * 30}ms` }}
    >
      {children}
    </span>
  );
}

/** the item under x, or the nearest one when x is in a gap or past the ends */
function slotAt(slots: { key: string; x: number; width: number }[], x: number): string | null {
  let nearest: string | null = null;
  let best = Infinity;
  for (const slot of slots) {
    if (x >= slot.x && x <= slot.x + slot.width) return slot.key;
    const distance = Math.min(Math.abs(x - slot.x), Math.abs(x - (slot.x + slot.width)));
    if (distance < best) {
      best = distance;
      nearest = slot.key;
    }
  }
  return nearest;
}

function pillTransition(horizontal: boolean, forward: boolean): string {
  const [start, end] = horizontal ? ['left', 'right'] : ['top', 'bottom'];
  const [crossStart, crossEnd] = horizontal ? ['top', 'bottom'] : ['left', 'right'];
  const lead = forward ? end : start;
  const trail = forward ? start : end;
  return `${lead} ${FRONT}, ${trail} ${BACK}, ${crossStart} ${CROSS}, ${crossEnd} ${CROSS}`;
}

/** offsetLeft/Top are always 0 here, each item sits in its own positioned <li> */
function rectWithin(element: HTMLElement, list: HTMLElement): Rect {
  const item = element.getBoundingClientRect();
  const box = list.getBoundingClientRect();
  return { x: item.left - box.left, y: item.top - box.top, width: item.width, height: item.height };
}
