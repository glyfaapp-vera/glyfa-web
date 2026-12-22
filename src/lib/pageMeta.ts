import { useEffect } from 'react';

// the site-wide description from index.html, put back when a page with its own closes
const siteDescription = () => document.querySelector('meta[name="description"]')?.getAttribute('data-site') ?? '';

/** the search-result description for this page; Google reads it once the page has run */
export function usePageDescription(description: string) {
  useEffect(() => {
    const tag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!tag) return;
    tag.content = description;
    return () => {
      tag.content = siteDescription();
    };
  }, [description]);
}
