import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { matchesSearch, pageOf, type Page } from '@/lib/paging';

// after Previous or Next, bring the top of the list back into view if it scrolled away
function useScrollToList<E extends HTMLElement>() {
  const listRef = useRef<E>(null);
  const scrollToList = useCallback(() => {
    const list = listRef.current;
    if (!list || list.getBoundingClientRect().top >= 0) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    list.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  }, []);
  return { listRef, scrollToList };
}

/**
 * search and pages for a list that arrives whole (services, a staff member's bookings).
 * leave `searchFields` out for pages only
 */
export function useClientList<T, E extends HTMLElement = HTMLUListElement>(
  items: readonly T[],
  searchFields?: (item: T) => readonly (string | null | undefined)[],
) {
  const [query, setQueryState] = useState('');
  const [requested, setRequested] = useState(1);
  const { listRef, scrollToList } = useScrollToList<E>();

  const matching = useMemo(
    () => (searchFields && query.trim() ? items.filter((item) => matchesSearch(query, searchFields(item))) : items),
    // the fields callback is usually written inline; the list and query are what change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, query],
  );
  // pageOf keeps the page in range when the list shrinks
  const page = pageOf(matching, requested);

  return {
    query,
    /** a new search starts on page 1 */
    setQuery: (next: string) => {
      setQueryState(next);
      setRequested(1);
    },
    page,
    goToPage: (next: number) => {
      setRequested(next);
      scrollToList();
    },
    listRef,
  };
}

const SEARCH_PAUSE_MS = 250;

type ServerState<T> = { status: 'loading'; previous: Page<T> | null } | { status: 'ready'; page: Page<T> } | { status: 'failed' };

/**
 * search and pages for a list the backend pages (change history, customers, activity log).
 * searches wait for a short pause in typing; a slower, older answer never replaces a newer one
 */
export function useServerList<T, E extends HTMLElement = HTMLUListElement>(
  fetchPage: (input: { page: number; search: string }) => Promise<Page<T>>,
  /** what else the list is narrowed by; a new one fetches again. go to page 1 when it changes */
  filter = '',
) {
  const [query, setQueryState] = useState('');
  const [search, setSearch] = useState('');
  const [requested, setRequested] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<ServerState<T>>({ status: 'loading', previous: null });
  const { listRef, scrollToList } = useScrollToList<E>();
  const fetchRef = useRef(fetchPage);
  // the latest fetch, updated after render; this effect runs before the one that fetches
  useEffect(() => {
    fetchRef.current = fetchPage;
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(query.trim());
      setRequested(1);
    }, SEARCH_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let current = true;
    setState((before) => ({ status: 'loading', previous: before.status === 'ready' ? before.page : before.status === 'loading' ? before.previous : null }));
    fetchRef
      .current({ page: requested, search })
      .then((page) => {
        if (current) setState({ status: 'ready', page });
      })
      .catch(() => {
        if (current) setState({ status: 'failed' });
      });
    return () => {
      current = false;
    };
  }, [requested, search, filter, attempt]);

  const page = state.status === 'ready' ? state.page : state.status === 'loading' ? state.previous : null;

  return {
    query,
    setQuery: setQueryState,
    /** what the list was last searched for, once typing paused */
    search,
    /** null until the first page arrives */
    page,
    /** the first page is on its way; later loads keep the old rows up */
    firstLoad: state.status === 'loading' && state.previous === null,
    busy: state.status === 'loading',
    failed: state.status === 'failed',
    retry: () => setAttempt((count) => count + 1),
    goToPage: (next: number) => {
      setRequested(next);
      scrollToList();
    },
    listRef,
  };
}
