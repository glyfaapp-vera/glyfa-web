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
 *
 * Phone bar (horizontal): press and slide along the bar and the pill lifts into a slightly bigger,
 * glowing bubble that follows the finger, stretching behind it the faster it moves and springing
 * back when it slows. The icon under the bubble swells like it's under a drop of water. Lifting
 * the finger opens that item; sliding well off the bar and letting go cancels. A tap still works
 * as a normal link. All of it is transforms and positions, no SVG filter, so it's the same on
 * iPhone and iPad (WebKit) as on Android.
 */

/** front edge: quick and smooth */
const FRONT = '240ms cubic-bezier(0.25, 0.8, 0.3, 1)';
/** back edge: catches up with a gentle overshoot */
const BACK = '460ms cubic-bezier(0.3, 1.2, 0.5, 1) 40ms';
/** the other axis, e.g. width changes when a label appears */
const CROSS = '300ms cubic-bezier(0.25, 0.8, 0.3, 1)';

/** hover droplet diameter, px */
const DROP = 30;

/** finger movement before a press becomes a drag, px */
const DRAG_SLOP = 6;
/** bubble width while dragging, px; a little wider than an icon tab */
const BUBBLE_WIDTH = 50;
/** how far the bubble pokes out above and below the bar while dragging, px */
const BUBBLE_LIFT = 3;
/** most the bubble stretches behind a fast finger, px */
const MAX_STRETCH = 30;
/** release this far above or below the bar to cancel, px */
const CANCEL_DISTANCE = 56;
/** share of the gap to the finger the bubble closes each frame: a quick, liquid follow */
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
  /** item positions at the start; the layout doesn't change mid-drag */
  slots: { key: string; x: number; width: number }[];
  box: { left: number; top: number; width: number; height: number };
}
export function GooeyNav({ items, activeKey, orientation, label, className }: GooeyNavProps) {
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
  // while dragging, the bubble is moved straight on the element each frame (transform only), so
  // React re-renders only when the item under the finger changes. smooth on phones and in Safari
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
      }));
    };
    measure();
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
      // lifts out of the active pill and flows to the finger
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
  const dropletStyle = hoverRect && !dragging
    ? { left: hoverRect.x, top: hoverRect.y, width: hoverRect.width, height: hoverRect.height }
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
            ? // the bar owns horizontal touch: no scroll, no text selection, no iOS link preview on long press
              'touch-none items-center justify-between gap-1 select-none [-webkit-touch-callout:none] [-webkit-tap-highlight-color:transparent]'
            : 'flex-col gap-1',
        )}
      >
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
          {/* drag bubble: outside the goo filter so the filter isn't redrawn every frame */}
          {horizontal && (
            <span
              ref={bubbleRef}
              className={cn(
                'absolute left-0 rounded-full bg-[#eeff00] will-change-transform',
                'shadow-[0_6px_18px_rgba(196,214,0,0.55),inset_0_1px_0_rgba(255,255,255,0.7)]',
                dragging ? 'opacity-100' : 'opacity-0',
              )}
              style={{ top: -BUBBLE_LIFT, bottom: -BUBBLE_LIFT, width: BUBBLE_WIDTH }}
            />
          )}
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
                aria-label={horizontal && !active ? item.label : undefined}
                className={cn(
                  'font-head flex items-center gap-2 rounded-full text-[#344054] transition-[background-color,transform,box-shadow] duration-200 active:scale-95',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2',
                  horizontal ? 'h-10' : 'h-9 px-3 text-[13px]',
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
                {(!horizontal || active) && <span className={cn(horizontal && 'animate-step')}>{item.label}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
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

/**
 * Position of an item relative to the list. Not offsetLeft/offsetTop: each item sits in its own
 * positioned <li>, so those are always 0.
 */
function rectWithin(element: HTMLElement, list: HTMLElement): Rect {
  const item = element.getBoundingClientRect();
  const box = list.getBoundingClientRect();
  return { x: item.left - box.left, y: item.top - box.top, width: item.width, height: item.height };
}
