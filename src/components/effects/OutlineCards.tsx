import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { zoomOf } from '@/lib/landingZoom';
import './outlineCards.css';

interface OutlineCardsProps {
  children: ReactNode;
  className?: string;
  /** gap between a card and its outline */
  offset?: number;
  /** corner radius of the outline */
  radius?: number;
  color?: string;
  /** for dark sections with light cards: the ring inverts against what's under it */
  invertRing?: boolean;
}

type Box = { left: number; top: number; right: number; bottom: number };

const FAST = 260;
const SLOW = 560;

// mouse only. the cursor becomes a ring, and an outline wraps whichever card
// (data-outline-card) it's over. moving across, the leading edge of the outline
// runs ahead and the trailing edge catches up, so it stretches from card to card
export function OutlineCards({ children, className, offset = 12, radius = 30, color = '#070b19', invertRing = false }: OutlineCardsProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const outlineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const ring = ringRef.current;
    const outline = outlineRef.current;
    if (!root || !ring || !outline) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let card: HTMLElement | null = null;
    let box: Box | null = null;
    const target = { x: 0, y: 0 };
    const ringAt = { x: 0, y: 0 };
    let frame = 0;
    let inside = false;

    // screen pixels back to layout pixels, which differ when the page is zoomed
    const boxFor = (element: HTMLElement): Box => {
      const outer = root.getBoundingClientRect();
      const rect = element.getBoundingClientRect();
      const zoom = zoomOf(root);
      return {
        left: (rect.left - outer.left) / zoom - offset,
        top: (rect.top - outer.top) / zoom - offset,
        right: (outer.right - rect.right) / zoom - offset,
        bottom: (outer.bottom - rect.bottom) / zoom - offset,
      };
    };

    const place = (next: Box, instant: boolean) => {
      const style = outline.style;
      if (instant || reduced || !box) {
        style.transitionDuration = '0ms, 0ms, 0ms, 0ms, 220ms';
      } else {
        // the edge on the side we're heading leads, the far edge lags
        const right = next.left > box.left;
        const down = next.top > box.top;
        style.transitionDuration = [
          right ? SLOW : FAST, // left
          down ? SLOW : FAST, // top
          right ? FAST : SLOW, // right
          down ? FAST : SLOW, // bottom
          220,
        ]
          .map((ms) => `${ms}ms`)
          .join(', ');
      }
      style.left = `${next.left}px`;
      style.top = `${next.top}px`;
      style.right = `${next.right}px`;
      style.bottom = `${next.bottom}px`;
      box = next;
    };

    // the ring trails the pointer a touch, which reads smoother than pinning it
    const tick = () => {
      frame = 0;
      const ease = reduced ? 1 : 0.28;
      ringAt.x += (target.x - ringAt.x) * ease;
      ringAt.y += (target.y - ringAt.y) * ease;
      ring.style.transform = `translate3d(${ringAt.x}px, ${ringAt.y}px, 0) translate(-50%, -50%)`;
      if (Math.abs(target.x - ringAt.x) + Math.abs(target.y - ringAt.y) > 0.3) frame = requestAnimationFrame(tick);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const outer = root.getBoundingClientRect();
      const zoom = zoomOf(root);
      target.x = (event.clientX - outer.left) / zoom;
      target.y = (event.clientY - outer.top) / zoom;
      if (!inside) {
        inside = true;
        ringAt.x = target.x;
        ringAt.y = target.y;
        root.setAttribute('data-ring', '');
      }
      if (!frame) frame = requestAnimationFrame(tick);

      const over = (event.target as HTMLElement).closest<HTMLElement>('[data-outline-card]');
      if (over && over !== card) {
        place(boxFor(over), !card);
        card = over;
        root.setAttribute('data-outlined', '');
      } else if (!over && card) {
        card = null;
        root.removeAttribute('data-outlined');
      }
    };

    const onLeave = () => {
      inside = false;
      card = null;
      root.removeAttribute('data-ring');
      root.removeAttribute('data-outlined');
    };

    // keep the outline glued to its card if the layout moves
    const onResize = () => {
      if (card) place(boxFor(card), true);
    };

    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerleave', onLeave);
    window.addEventListener('resize', onResize);
    return () => {
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(frame);
    };
  }, [offset]);

  return (
    <div ref={rootRef} className={cn('outline-cards relative', className)}>
      {children}
      <div
        ref={outlineRef}
        aria-hidden="true"
        className="outline-cards-outline pointer-events-none absolute"
        style={{ borderRadius: radius, borderColor: color }}
      />
      {/* outer moves with the mouse, inner shrinks; scaling the mover would scale its travel too */}
      <div ref={ringRef} aria-hidden="true" className={cn('pointer-events-none absolute top-0 left-0 will-change-transform', invertRing && 'mix-blend-difference')}>
        <div className="outline-cards-ring" style={{ borderColor: invertRing ? '#ffffff' : color }} />
      </div>
    </div>
  );
}
