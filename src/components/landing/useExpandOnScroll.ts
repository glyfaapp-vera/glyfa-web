import { useEffect, type RefObject } from 'react';

// grows a panel into place as it scrolls up the screen: it starts narrower with rounded
// corners and opens out to its full width with square ones. the panel's look comes from the
// .expand-panel rule, this only feeds it --expand from 0 to 1. scroll work only happens
// while the panel is near the screen
/** `layout` re-attaches it when the section swaps between its phone and desktop layouts */
export function useExpandOnScroll(ref: RefObject<HTMLElement | null>, layout?: unknown) {
  useEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      panel.style.setProperty('--expand', '1');
      return;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      const top = panel.getBoundingClientRect().top;
      const height = window.innerHeight;
      // starts as its top edge comes up from the bottom, done by the time it's 30% down
      const progress = Math.min(1, Math.max(0, (height - top) / (height * 0.7)));
      panel.style.setProperty('--expand', progress.toFixed(4));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const near = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          window.addEventListener('scroll', onScroll, { passive: true });
          window.addEventListener('resize', onScroll);
          update();
        } else {
          window.removeEventListener('scroll', onScroll);
          window.removeEventListener('resize', onScroll);
          update();
        }
      },
      { rootMargin: '200px 0px' },
    );
    near.observe(panel);
    update();
    return () => {
      near.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [ref, layout]);
}
