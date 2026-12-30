import { useCallback, useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BoxIcon } from '@/components/app/NavIcons';
import { Button } from '@/components/ui/Button';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { stockCopy as copy } from '@/data/stockCopy';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { usePageTitle } from '@/pages/app/usePageTitle';
import { stockApi, type StockItem } from '@/services/stockApi';
import { Icon } from '../customerBooking/BookingParts';
import { LoadFailed } from '../customers/LoadFailed';
import { formatNaira } from '../services/serviceRules';
import { amountText } from '../visit/jobRules';
import { AddItemSheet, ItemView } from './ItemView';
import { daysText, fillOf, levelOf, shoppingList, worthOf } from './stockRules';
import addCircle from '@/assets/icons/solar-add-circle.svg';
import arrowRight from '@/assets/icons/solar-arrow-right.svg';
import danger from '@/assets/icons/solar-danger.svg';

type Filter = 'all' | 'low' | 'out' | `cat:${string}`;

export function ItemThumb({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#f4f5f7] text-[#070b19] [&_svg]:h-5 [&_svg]:w-5', className)}>
      <BoxIcon />
    </span>
  );
}

// /app/stock/:itemId? — M-07.1 and M-07.4, with the item (M-07.2) as its own page on phones and beside the list on desktop
export function StockPage() {
  usePageTitle(copy.title);
  const { business } = useAppData();
  const { itemId } = useParams();
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const [items, setItems] = useState<StockItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  // M-12.2's "Add it to Stock" arrives with the add sheet open
  const arrivedToAdd = Boolean((useLocation().state as { add?: boolean } | null)?.add);
  const [adding, setAdding] = useState(arrivedToAdd);
  const timing = useSkeletonTiming(!items && !failed);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setItems(await stockApi.listItems());
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;

  const replace = (next: StockItem) => setItems((current) => current && current.map((item) => (item.id === next.id ? next : item)));

  // phones: the item is its own page
  if (itemId && !desktop) {
    return <ItemView key={itemId} id={itemId} layout="page" onBack={() => navigate('/app/stock')} onChange={replace} />;
  }

  const heading = (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h1 tabIndex={-1} className="font-head text-[28px] leading-[42px] font-semibold text-[#070b19] outline-none">
          {copy.title}
        </h1>
        {items && <p className="mt-0.5 text-[13px] text-[#666666]">{copy.summary(items.length, formatNaira(worthOf(items)))}</p>}
      </div>
      <Button variant="outline" className={cn(darkButtonClass, 'mt-[11px] h-[38px] shrink-0 gap-1.5 rounded-[14px] px-3.5 text-[14px] lg:h-[38px] lg:text-[14px]')} onClick={() => setAdding(true)}>
        <Icon src={addCircle} className="h-[18px] w-[18px] invert" />
        {copy.add}
      </Button>
    </div>
  );

  if (failed) {
    return (
      <div className="font-body flex flex-col gap-[18px]">
        {heading}
        <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={() => void load()} />
      </div>
    );
  }
  if (!items) {
    return (
      <div className="font-body flex flex-col gap-[18px]">
        {heading}
        {timing.showSkeleton && <ListRowsSkeleton rows={4} withPill={false} />}
      </div>
    );
  }

  const low = items.filter((item) => levelOf(item) === 'low');
  const out = items.filter((item) => levelOf(item) === 'out');
  const categories = [...new Set(items.map((item) => item.category).filter((category): category is string => Boolean(category)))];
  const shown = items.filter((item) => (filter === 'all' ? true : filter === 'low' ? levelOf(item) === 'low' : filter === 'out' ? levelOf(item) === 'out' : item.category === filter.slice(4)));
  const firstLow = [...low].sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99))[0];
  const list = filter === 'low' || filter === 'out' ? shoppingList(filter === 'low' ? [...low, ...out] : out) : null;
  const selected = desktop ? (items.find((item) => item.id === itemId) ?? items[0]) : undefined;
  const chips: { key: Filter; label: string }[] = [
    { key: 'all', label: copy.filters.all },
    { key: 'low', label: copy.filters.low(low.length) },
    { key: 'out', label: copy.filters.out(out.length) },
    ...categories.map((category) => ({ key: `cat:${category}` as Filter, label: category })),
  ];

  function shareList() {
    if (!list) return;
    window.open(`https://wa.me/?text=${encodeURIComponent(copy.shopping.message(list.text))}`, '_blank', 'noopener');
  }

  return (
    <div className="animate-step font-body flex flex-col gap-[18px] lg:grid lg:grid-cols-[minmax(0,1fr)_404px] lg:items-start lg:gap-7 lg:pt-2">
      <div className="flex min-w-0 flex-col gap-[18px]">
        {heading}
        <div role="radiogroup" aria-label={copy.filterLabel} className="relative -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] lg:mx-0 lg:px-0">
          <GooeyPill activeKey={filter} fill="bg-[#070b19]" />
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              role="radio"
              aria-checked={chip.key === filter}
              data-goo-active={chip.key === filter}
              onClick={() => setFilter(chip.key)}
              className={cn(
                'group h-9 shrink-0 rounded-full border px-3.5 text-[13px] whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none',
                chip.key === filter ? 'border-transparent font-semibold text-white' : 'border-[#e2e4e9] bg-white font-medium text-[#666666] hover:border-[#070b19]',
              )}
            >
              <span className={gooeyLabel}>{chip.label}</span>
            </button>
          ))}
        </div>

        {filter === 'all' && low.length > 0 && firstLow && (
          <button type="button" onClick={() => setFilter('low')} className="flex items-center gap-3 rounded-[20px] bg-[#fceded] px-4 py-3.5 text-left transition-colors hover:bg-[#fae0e0] focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none">
            <Icon src={danger} className="h-5 w-5" />
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold text-[#d63030]">{copy.lowTitle(low.length)}</span>
              {firstLow.daysLeft !== null && <span className="mt-0.5 block text-[13px] text-[#666666]">{copy.lowLine(firstLow.name.replace(/\s*\(.*\)$/, ''), daysText(firstLow.daysLeft))}</span>}
            </span>
            <span className="text-[14px] font-semibold text-[#070b19]">{copy.see}</span>
          </button>
        )}

        {items.length === 0 ? (
          <p className="text-[14px] text-[#666666]">{copy.empty}</p>
        ) : shown.length === 0 ? (
          <p className="text-[14px] text-[#666666]">{copy.emptyFilter}</p>
        ) : (
          <ul className="overflow-hidden rounded-[24px] bg-white shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
            {shown.map((item, index) => (
              <li key={item.id} className={cn(index > 0 && 'border-t border-[#e2e4e9]')}>
                <ItemRow item={item} timing={filter === 'low' || filter === 'out'} active={selected?.id === item.id} onOpen={() => navigate(`/app/stock/${item.id}`, { replace: desktop })} />
              </li>
            ))}
          </ul>
        )}

        {list && (
          <section className="flex flex-col gap-3 rounded-[22px] bg-[#faffcc] p-[18px] motion-safe:animate-step">
            <h2 className="text-[15px] font-semibold text-[#070b19]">{copy.shopping.title}</h2>
            <p className="text-[13px] leading-[19px] text-[#666666]">{copy.shopping.text(list.text, formatNaira(list.total))}</p>
            <Button variant="outline" className={cn(darkButtonClass, 'h-[46px] rounded-[16px] text-[15px] lg:h-[46px] lg:text-[15px]')} onClick={shareList}>
              {copy.shopping.share}
              <Icon src={arrowRight} className="h-[18px] w-[18px] invert" />
            </Button>
          </section>
        )}
      </div>

      {desktop && selected && <ItemView key={selected.id} id={selected.id} layout="panel" onBack={() => navigate('/app/stock')} onChange={replace} />}
      {adding && (
        <AddItemSheet
          onClose={() => setAdding(false)}
          onAdded={(item) => {
            setItems((current) => (current ? [...current, item] : [item]));
            setAdding(false);
          }}
        />
      )}
    </div>
  );
}

function ItemRow({ item, timing, active, onOpen }: { item: StockItem; timing: boolean; active: boolean; onOpen: () => void }) {
  const level = levelOf(item);
  const warn = level !== 'ok';
  const pill = level === 'out' ? copy.out : timing && item.daysLeft ? copy.daysLeft(daysText(item.daysLeft)) : copy.low;
  return (
    <button type="button" onClick={onOpen} aria-current={active ? 'true' : undefined} className={cn('flex w-full items-center gap-3 px-4 py-[13px] text-left transition-colors focus-visible:bg-[#f9fafb] focus-visible:outline-none', active ? 'bg-[#faffcc]' : 'hover:bg-[#f9fafb]')}>
      <ItemThumb />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="truncate text-[15px] font-semibold text-[#070b19]">{item.name}</span>
          <span className={cn('shrink-0 text-[14px] font-semibold', warn ? 'text-[#d63030]' : 'text-[#070b19]')}>{level === 'out' ? copy.zeroLeft : amountText(item)}</span>
        </span>
        <span className="mt-1.5 flex items-center gap-2">
          <span className="relative h-1.5 w-[120px] overflow-hidden rounded-[3px] bg-[#f4f5f7]">
            <span className={cn('absolute inset-y-0 left-0 rounded-[3px] transition-[width] duration-700 ease-out motion-reduce:transition-none', warn ? 'bg-[#d63030]' : 'bg-[#070b19]')} style={{ width: `${Math.max(level === 'out' ? 3 : 0, fillOf(item) * 100)}%` }} />
          </span>
          {warn && <span className={cn('rounded-full px-2.5 py-1 text-[12px] leading-[15px] font-semibold', level === 'out' ? 'bg-[#d63030] text-white' : 'bg-[#fceded] text-[#d63030]')}>{pill}</span>}
        </span>
      </span>
    </button>
  );
}
