import { useEffect, useRef, type ReactNode } from 'react';
import './landing.css';

interface RiseOverProps {
  /** the section that holds still */
  under: ReactNode;
  /** the section that slides up over it */
  over: ReactNode;
}

// the next section laid over the one before like a card: `under` stops once its bottom reaches
// the bottom of the screen, `over` slides up across it with rounded top corners and a shadow,
// and both settle (square corners, `under` dimmed) as `over` reaches the top. follows the
// scroll both ways. people who've asked for less motion just get the two sections in a row
export function RiseOver({ under, over }: RiseOverProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const underRef = useRef<HTMLDivElement>(null);
  const overRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const underEl = underRef.current;
    const overEl = overRef.current;
    if (!root || !underEl || !overEl) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    root.setAttribute('data-rising', '');

    // `under` sticks with its bottom on the screen's bottom. in layout px: the landing page
    // is shrunk with zoom on laptops, so screen px are divided back out
    const place = () => {
      const zoom = underEl.offsetHeight ? underEl.getBoundingClientRect().height / underEl.offsetHeight : 1;
      underEl.style.top = `${window.innerHeight / zoom - underEl.offsetHeight}px`;
    };

    let frame = 0;
    const update = () => {
      frame = 0;
      const top = overEl.getBoundingClientRect().top;
      const height = window.innerHeight;
      // 0 as its top edge comes up from the bottom of the screen, 1 once it's near the top
      const progress = Math.min(1, Math.max(0, (height - top) / (height * 0.85)));
      root.style.setProperty('--rise', progress.toFixed(4));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const onResize = () => {
      place();
      onScroll();
    };

    place();
    update();
    const resize = new ResizeObserver(onResize);
    resize.observe(underEl);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      root.removeAttribute('data-rising');
      underEl.style.top = '';
    };
  }, []);

  return (
    <div ref={rootRef} className="rise-over">
      <div ref={underRef} className="rise-under">
        {under}
      </div>
      <div aria-hidden="true" className="rise-shadow" />
      <div ref={overRef} className="rise-top">
        {over}
      </div>
    </div>
  );
}
