import type { ReactNode, Ref } from 'react';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { Pager } from '@/components/ui/Pager';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { listCopy } from '@/data/listCopy';
import type { useServerList } from '@/hooks/usePagedList';
import { cn } from '@/lib/cn';
import type { Page } from '@/lib/paging';

interface PagedRowsProps<T> {
  page: Page<T>;
  /** what was searched for; picks "nothing matches" over the empty message */
  search?: string;
  empty: string;
  getKey: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  onPage: (page: number) => void;
  busy?: boolean;
  listRef?: Ref<HTMLUListElement>;
}

/** the rows of one page, with the pager under them */
export function PagedRows<T>({ page, search = '', empty, getKey, renderItem, onPage, busy = false, listRef }: PagedRowsProps<T>) {
  if (page.total === 0) {
    return (
      <p role="status" className="font-body text-[13px] text-[#5b6475]">
        {search.trim() ? listCopy.noMatches(search) : empty}
      </p>
    );
  }
  return (
    <>
      <ul
        ref={listRef}
        aria-busy={busy || undefined}
        className={cn('flex scroll-mt-24 flex-col gap-2.5 transition-opacity duration-200', busy && 'opacity-60')}
      >
        {page.items.map((item) => (
          <li key={getKey(item)}>{renderItem(item)}</li>
        ))}
      </ul>
      <Pager page={page.page} totalPages={page.totalPages} onPage={onPage} busy={busy} />
    </>
  );
}

interface ServerPagedListProps<T> {
  list: ReturnType<typeof useServerList<T>>;
  empty: string;
  loadFailed?: string;
  getKey: (item: T) => string;
  renderItem: (item: T) => ReactNode;
}

/** a list the backend pages: skeleton first, then rows; old rows stay up while the next page loads */
export function ServerPagedList<T>({ list, empty, loadFailed = listCopy.loadFailed, getKey, renderItem }: ServerPagedListProps<T>) {
  const { showSkeleton, showContent } = useSkeletonTiming(list.firstLoad);

  if (list.failed) {
    return (
      <>
        <Callout tone="error" live>
          {loadFailed}
        </Callout>
        <Button variant="outline" fullWidth className="mt-4" onClick={list.retry}>
          {listCopy.retry}
        </Button>
      </>
    );
  }
  if (showSkeleton) return <ListRowsSkeleton rows={4} withPill={false} />;
  if (!showContent || !list.page) return null;
  return (
    <SkeletonReveal>
      <PagedRows
        page={list.page}
        search={list.search}
        empty={empty}
        getKey={getKey}
        renderItem={renderItem}
        onPage={list.goToPage}
        busy={list.busy}
        listRef={list.listRef}
      />
    </SkeletonReveal>
  );
}
