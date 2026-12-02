import { useEffect } from 'react';

/** tab title, " · glyfa" appended. screen readers announce it on navigation */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · glyfa`;
  }, [title]);
}
