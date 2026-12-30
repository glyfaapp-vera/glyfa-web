import type { ReactNode } from 'react';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { Pager } from '@/components/ui/Pager';
import { customerCopy } from '@/data/customerCopy';
import { listCopy } from '@/data/listCopy';
import type { useServerList } from '@/hooks/usePagedList';
import { cn } from '@/lib/cn';
import type { Customer } from '@/services/customerTypes';
import { LoadFailed } from './LoadFailed';
import check from '@/assets/icons/check-success.svg';

const copy = customerCopy.list;

/** sized by className */
/** a photo when there is one (M-06.5), else the first letter */
export function Avatar({ name, photo, className }: { name: string; photo?: string | null; className?: string }) {
  if (photo) return <img src={photo} alt="" aria-hidden="true" className={cn('shrink-0 rounded-full object-cover', className)} />;
  return (
    <span aria-hidden="true" className={cn('font-head flex shrink-0 items-center justify-center rounded-full bg-[#edf1f6] font-semibold text-[#070b19]', className)}>
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

export function ConsentPill({ agreed }: { agreed: boolean }) {
  return (
    <span className={cn('font-body inline-flex h-[23px] shrink-0 items-center gap-1 rounded-full px-[9px] text-[12px] font-semibold', agreed ? 'bg-[#e0f7e5] text-[#147a3d]' : 'bg-white text-[#4c5b73]')}>
      {agreed && <img src={check} alt="" aria-hidden="true" className="h-3 w-3" />}
      {agreed ? copy.agreed : copy.notAgreed}
    </span>
  );
}

export function SwitchRow({ title, description, checked, disabled, onChange }: { title: string; description: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div className="font-body flex min-h-[62px] items-center gap-3 rounded-[14px] border border-[#dce2eb] bg-white py-3 pl-3.5 pr-3">
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium leading-[17px] text-[#070b19]">{title}</p>
        <p className="mt-0.5 text-[12px] leading-[15px] text-[#4c5b73]">{description}</p>
      </div>
      <Switch size="lg" checked={checked} disabled={disabled} label={title} onChange={onChange} />
    </div>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <h2 className="font-body text-[13px] font-semibold leading-4 text-[#4c5b73]">{children}</h2>;
}

interface CustomerRowsProps {
  list: ReturnType<typeof useServerList<Customer>>;
  empty: string;
  className?: string;
  pagerClassName?: string;
  /** column names, above the rows */
  header?: ReactNode;
  renderRow: (customer: Customer) => ReactNode;
}

/** one page of customers: skeleton first, then rows; old rows stay up while the next page loads */
export function CustomerRows({ list, empty, className, pagerClassName, header, renderRow }: CustomerRowsProps) {
  const { showSkeleton, showContent } = useSkeletonTiming(list.firstLoad);
  if (list.failed) return <LoadFailed message={copy.loadFailed} retryLabel={listCopy.retry} onRetry={list.retry} />;
  if (showSkeleton) return <ListRowsSkeleton rows={5} withPill={false} />;
  if (!showContent || !list.page) return null;
  const { items, total, page, totalPages } = list.page;
  return (
    <SkeletonReveal>
      {total === 0 ? (
        <p role="status" className="font-body py-6 text-center text-[14px] text-[#4c5b73]">
          {list.search ? listCopy.noMatches(list.search) : empty}
        </p>
      ) : (
        <>
          {header}
          <ul ref={list.listRef} aria-busy={list.busy || undefined} className={cn('flex scroll-mt-24 flex-col transition-opacity duration-200', list.busy && 'opacity-60', className)}>
            {items.map((customer) => (
              <li key={customer.id}>{renderRow(customer)}</li>
            ))}
          </ul>
          <Pager page={page} totalPages={totalPages} onPage={list.goToPage} busy={list.busy} className={pagerClassName} />
        </>
      )}
    </SkeletonReveal>
  );
}
