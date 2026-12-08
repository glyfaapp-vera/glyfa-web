import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
  type HTMLAttributes,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/cn';
import { FluidGlass, type FluidGlassProps, type GlassPaint } from './FluidGlass';

interface GlassHeadingProps extends HTMLAttributes<HTMLHeadingElement> {
  as?: ElementType;
  children: ReactNode;
  /** glass diameter in px; defaults to about two lines of the heading */
  glassSize?: number;
  glass?: Partial<Omit<FluidGlassProps, 'paint' | 'active'>>;
}

// mouse only, and only where it can run smoothly
const canUseGlass = () =>
  typeof window !== 'undefined' &&
  'WebGL2RenderingContext' in window &&
  window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// redraws the heading onto the glass canvas word by word, at the exact spots the browser
// laid them out, so swapping the real text for the canvas copy can't be seen
function paintHeading(heading: HTMLElement, overlay: HTMLElement): GlassPaint {
  return (ctx) => {
    const origin = overlay.getBoundingClientRect();
    // positions come back in screen pixels, font sizes in layout pixels; they differ on zoomed laptops
    const zoom = heading.offsetWidth ? heading.getBoundingClientRect().width / heading.offsetWidth : 1;
    const scaled = (value: string) => `${parseFloat(value) * zoom}px`;
    const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent ?? '';
      const parent = node.parentElement;
      if (!parent || !text.trim()) continue;
      const style = getComputedStyle(parent);
      ctx.font = `${style.fontStyle} ${style.fontWeight} ${scaled(style.fontSize)} ${style.fontFamily}`;
      ctx.fillStyle = style.color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : scaled(style.letterSpacing);
      for (const match of text.matchAll(/\S+/g)) {
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        const rect = range.getClientRects()[0];
        if (!rect) continue;
        const ascent = ctx.measureText(match[0]).fontBoundingBoxAscent;
        ctx.fillText(match[0], rect.left - origin.left, rect.top - origin.top + ascent);
      }
    }
    // shapes inside the heading (the hero ring) opt in with data-glass-path
    heading.querySelectorAll<SVGPathElement>('path[data-glass-path]').forEach((path) => {
      const svg = path.ownerSVGElement;
      const box = svg?.viewBox.baseVal;
      if (!svg || !box?.width) return;
      const rect = svg.getBoundingClientRect();
      ctx.save();
      ctx.translate(rect.left - origin.left, rect.top - origin.top);
      ctx.scale(rect.width / box.width, rect.height / box.height);
      ctx.fillStyle = path.getAttribute('fill') ?? '#000';
      ctx.fill(new Path2D(path.getAttribute('d') ?? ''));
      ctx.restore();
    });
  };
}

// each word of the heading in its own span so it can blur in after the one before, the same
// reveal as the sign-in headings. coloured spans and shapes inside keep their place; spaces
// and line breaks stay plain text, so the layout doesn't move
const WORD_STAGGER_MS = 90;

function splitWords(children: ReactNode, counter: { index: number }): ReactNode {
  return Children.map(children, (child) => {
    if (typeof child === 'string' || typeof child === 'number') {
      return String(child)
        .split(/(\s+)/)
        .map((part, at) => {
          if (!part || /^\s+$/.test(part)) return part;
          const delay = counter.index++ * WORD_STAGGER_MS;
          return (
            <span key={at} className="heading-word" style={{ '--word-delay': `${delay}ms` } as CSSProperties}>
              {part}
            </span>
          );
        });
    }
    if (isValidElement<{ children?: ReactNode }>(child) && typeof child.type === 'string' && child.props.children !== undefined) {
      return cloneElement(child as ReactElement<{ children?: ReactNode }>, undefined, splitWords(child.props.children, counter));
    }
    return child;
  });
}

// a heading that grows a glass prism under the mouse. the real heading stays in the page
// for screen readers and search; it only goes see-through while the canvas copy is up
export function GlassHeading({ as: Tag = 'h2', children, className, glassSize, glass, onPointerEnter, onPointerLeave, ...rest }: GlassHeadingProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState<{ x: number; y: number } | null>(null);
  const [active, setActive] = useState(false);
  const [live, setLive] = useState(false);
  const [paintKey, setPaintKey] = useState(0);
  const enabled = useRef<boolean | null>(null);

  // the words blur in each time the heading comes on screen, like the tags beside it
  useEffect(() => {
    const heading = headingRef.current;
    if (!heading) return;
    const observer = new IntersectionObserver(([entry]) => heading.toggleAttribute('data-shown', Boolean(entry?.isIntersecting)), {
      rootMargin: '0px 0px -12% 0px',
    });
    observer.observe(heading);
    return () => observer.disconnect();
  }, []);

  const size = glassSize ?? 150;
  const pad = Math.round(size / 2 + 24);

  const enter = (event: PointerEvent<HTMLHeadingElement>) => {
    onPointerEnter?.(event);
    if (event.pointerType !== 'mouse') return;
    enabled.current ??= canUseGlass();
    if (!enabled.current) return;
    setMounted((value) => value ?? { x: event.clientX, y: event.clientY });
    setActive(true);
    setPaintKey((value) => value + 1);
  };

  const leave = (event: PointerEvent<HTMLHeadingElement>) => {
    onPointerLeave?.(event);
    setActive(false);
  };

  const paint: GlassPaint = (ctx, width, height) => {
    if (headingRef.current && overlayRef.current) paintHeading(headingRef.current, overlayRef.current)(ctx, width, height);
  };

  return (
    <div className="relative">
      <Tag
        ref={headingRef}
        className={cn('heading-reveal', className, live && 'opacity-0')}
        onPointerEnter={enter}
        onPointerLeave={leave}
        {...rest}
      >
        {splitWords(children, { index: 0 })}
      </Tag>
      {mounted && (
        <div ref={overlayRef} className="pointer-events-none absolute" style={{ inset: -pad }}>
          <FluidGlass
            className="absolute inset-0"
            active={active}
            start={mounted}
            paint={paint}
            paintKey={String(paintKey)}
            size={size}
            shape="pill"
            shapes={['pill']}
            morphOnClick={false}
            onShown={() => setLive(true)}
            onHidden={() => {
              setLive(false);
              setMounted(null);
            }}
            {...glass}
          />
        </div>
      )}
    </div>
  );
}
