import { useEffect, useState, type RefObject } from 'react';

/** whether it's on screen. `once` stays true after the first time, for things that appear */
export function useInView(ref: RefObject<Element | null>, { once = false, threshold = 0, margin = '0px' } = {}): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const now = entry?.isIntersecting ?? false;
        if (once && !now) return;
        setInView(now);
        if (once) observer.disconnect();
      },
      { threshold, rootMargin: margin },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, once, threshold, margin]);
  return inView;
}
