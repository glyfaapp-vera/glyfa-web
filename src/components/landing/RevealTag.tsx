import { useEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { cn } from '@/lib/cn';
import './landing.css';

// fades in, rises and settles once it's well on screen, and fades out when scrolled
// away. same motion as the tags in "what glyfa brings"
export function Reveal({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => element.toggleAttribute('data-shown', Boolean(entry?.isIntersecting)),
      // only counts as on screen once it's clear of the bottom 20%
      { rootMargin: '0px 0px -20% 0px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={cn('tag-reveal', className)} style={style}>
      {children}
    </div>
  );
}

// a slanted tag
export function RevealTag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Reveal>
      <p className={className}>{children}</p>
    </Reveal>
  );
}

/** the same fade for everything under `root` that matches `selector`, each as it comes on screen */
export function useRevealOnView(root: RefObject<HTMLElement | null>, selector = '[data-reveal-row]') {
  useEffect(() => {
    const elements = root.current?.querySelectorAll<HTMLElement>(selector);
    if (!elements?.length) return;
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.target.toggleAttribute('data-shown', entry.isIntersecting)),
      { rootMargin: '0px 0px -20% 0px' },
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [root, selector]);
}
