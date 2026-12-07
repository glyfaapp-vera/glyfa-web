// one way to glide to a section, used by every in-page link on the landing page.
// when the smooth-scroll engine (Lenis) is running it does the scrolling, otherwise
// a small eased loop does. either way it's slow and eased, never a jump

interface ScrollEngine {
  scrollTo: (target: number, options: { duration: number; easing: (t: number) => number; onComplete?: () => void; lock?: boolean }) => void;
}

let engine: ScrollEngine | null = null;

export function setScrollEngine(next: ScrollEngine | null) {
  engine = next;
}

// clear of the floating island
const OFFSET = 96;

const easeInOutQuart = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);

// longer trips take longer, within limits, so nothing ever whips past
const durationFor = (distance: number) => Math.min(2.2, Math.max(1.1, 0.9 + distance / 3200));

let frame = 0;

export function scrollToTarget(target: Element | number, onComplete?: () => void) {
  const to = typeof target === 'number' ? target : target.getBoundingClientRect().top + window.scrollY - OFFSET;
  const from = window.scrollY;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration = reduced ? 0 : durationFor(Math.abs(to - from));

  if (engine) {
    engine.scrollTo(to, { duration, easing: easeInOutQuart, onComplete, lock: true });
    return;
  }

  cancelAnimationFrame(frame);
  if (!duration) {
    window.scrollTo(0, to);
    onComplete?.();
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / (duration * 1000));
    window.scrollTo(0, from + (to - from) * easeInOutQuart(t));
    if (t < 1) frame = requestAnimationFrame(step);
    else onComplete?.();
  };
  frame = requestAnimationFrame(step);
}

/** glide to "#section" if it's on this page. returns false if there's nothing to glide to */
export function scrollToHash(hash: string, onComplete?: () => void) {
  const element = hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
  if (!element) return false;
  scrollToTarget(element, onComplete);
  history.replaceState(null, '', hash);
  return true;
}
