import { Button } from '@/components/ui/Button';
import { listCopy } from '@/data/listCopy';
import { cn } from '@/lib/cn';

interface PagerProps {
  page: number;
  totalPages: number;
  onPage: (page: number) => void;
  /** while the next page loads */
  busy?: boolean;
  className?: string;
}

// DESIGN-PENDING: Previous, "Page 2 of 4", Next. hidden when everything fits on one page
export function Pager({ page, totalPages, onPage, busy = false, className }: PagerProps) {
  if (totalPages <= 1) return null;
  const buttonClass = 'h-10 min-w-[104px] px-4 text-[13px] lg:h-9 lg:text-[13px]';

  return (
    <nav aria-label={listCopy.pages} className={cn('mt-4 flex items-center justify-between gap-3', className)}>
      <Button variant="outline" className={buttonClass} disabled={page <= 1 || busy} onClick={() => onPage(page - 1)}>
        {listCopy.previous}
      </Button>
      <p aria-live="polite" className="font-body text-center text-[13px] text-[#5b6475] lg:text-[12px]">
        {listCopy.pageOf(page, totalPages)}
      </p>
      <Button variant="outline" className={buttonClass} disabled={page >= totalPages || busy} onClick={() => onPage(page + 1)}>
        {listCopy.next}
      </Button>
    </nav>
  );
}
