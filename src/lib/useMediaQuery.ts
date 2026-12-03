import { useSyncExternalStore } from 'react';

/** live result of a CSS media query, e.g. "(min-width: 1024px)" */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Tailwind's lg breakpoint, where the desktop layouts start */
export const useIsDesktop = () => useMediaQuery('(min-width: 1024px)');
