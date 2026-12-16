import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { CHIP_GOO, gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { SearchField } from '@/components/ui/SearchField';
import { customerCopy } from '@/data/customerCopy';
import { useServerList } from '@/hooks/usePagedList';
import { cn } from '@/lib/cn';
import { formatPhoneForDisplay } from '@/lib/phone';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { customerApi, type Customer, type CustomerFilter, type CustomerStats } from '@/services/customerApi';
import { RoundButton } from '../calendar/CalendarControls';
import { whatsAppLink } from '../calendar/visitRules';
import { Avatar, ConsentPill, CustomerRows } from './CustomerParts';
import { firstName, shortDay, visitDay } from './customerRules';
import arrowRight from '@/assets/icons/arrow-right.svg';
import download from '@/assets/icons/download.svg';
import lock from '@/assets/icons/lock.svg';
import plus from '@/assets/icons/plus.svg';

const copy = customerCopy.list;
const FILTERS: readonly CustomerFilter[] = ['all', 'agreed', 'not-agreed', 'imported'];
const COLUMNS = 'grid grid-cols-[1.4fr_1.2fr_1fr_0.8fr_1.6fr] items-center px-5 xl:grid-cols-[260px_170px_150px_130px_minmax(0,1fr)]';

// M-38.1 and, for imported contacts, M-38.6
export function CustomerList({ onAdd, onMarketingList }: { onAdd: () => void; onMarketingList: () => void }) {
  const { business } = useAppData();
  const desktop = useIsDesktop();
  const [params, setParams] = useSearchParams();
  const requested = params.get('show') as CustomerFilter | null;
  const filter = requested && FILTERS.includes(requested) ? requested : 'all';
  const list = useServerList<Customer>((input) => customerApi.listCustomers({ ...input, filter }), filter);
  const [stats, setStats] = useState<CustomerStats | null>(null);

  // the counts are extra: the list works without them
  useEffect(() => {
    let cancelled = false;
    customerApi
      .getStats()
      .then((next) => !cancelled && setStats(next))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  function pick(next: CustomerFilter) {
    setParams(next === 'all' ? {} : { show: next }, { replace: true });
    list.goToPage(1);
  }

  const counts = stats && { all: stats.customers, agreed: stats.agreedToMarketing, 'not-agreed': stats.notAgreed, imported: stats.imported };
  const imported = filter === 'imported';
  const askUrl = (customer: Customer) =>
    `${whatsAppLink(customer.phone)}?text=${encodeURIComponent(copy.askMessage(firstName(customer.name), business.profile.name ?? business.ownerName))}`;

  return (
    <div className="flex flex-col gap-3 lg:gap-5 lg:pt-2">
      <div className="flex items-start justify-between gap-3 lg:items-center">
        <AuthHeading
          title={copy.title}
          // keeps its line while the counts load
          description={counts ? copy.subtitle(counts.all, counts.agreed) : ' '}
          className="mb-0 lg:mb-0 lg:[&_h1]:text-[28px] [&>p]:mt-1 lg:[&>p]:text-[15px]"
        />
        <div className="hidden shrink-0 gap-3 lg:flex">
          <Button variant="outline" className="h-10 lg:h-10" onClick={onMarketingList}>
            <ButtonIcon name="download" />
            {copy.marketingList}
          </Button>
          <Button className="h-10 lg:h-10" onClick={onAdd}>
            <ButtonIcon name="plus" />
            {copy.add}
          </Button>
        </div>
        <RoundButton icon={download} label={copy.marketingList} onClick={onMarketingList} className="h-11 w-11 lg:hidden" />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row-reverse lg:items-center lg:justify-between">
        <SearchField value={list.query} onChange={list.setQuery} label={copy.search} className="lg:w-[240px] lg:shrink-0 xl:w-[300px]" />
        <div role="group" aria-label={copy.filterLabel} className="relative -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] lg:mx-0 lg:px-0">
          <GooeyPill activeKey={filter} {...CHIP_GOO} />
          {FILTERS.map((option) => (
            <FilterChip key={option} active={option === filter} onClick={() => pick(option)}>
              {counts ? copy.filters[option](counts[option]) : copy.filters[option](0).replace(/ 0$/, '')}
            </FilterChip>
          ))}
        </div>
      </div>

      {imported && (
        <div className="font-body flex gap-2.5 rounded-[14px] bg-[#f6ff99] px-3.5 py-3 text-[#070b19]">
          <img src={lock} alt="" aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
          <div>
            <p className="text-[14px] font-semibold leading-[17px]">{copy.importedTitle}</p>
            <p className="mt-0.5 text-[13px] leading-4">{copy.importedBody}</p>
          </div>
        </div>
      )}

      {desktop ? (
        <section className="overflow-hidden rounded-[16px] border border-[#dce2eb] bg-white">
          <CustomerRows
            list={list}
            empty={copy.empty[filter]}
            pagerClassName="mt-0 border-t border-[#dce2eb] px-5 py-3"
            header={
              <div aria-hidden="true" className={cn(COLUMNS, 'font-body h-[39px] text-[12px] font-semibold text-[#4c5b73]')}>
                <span>{copy.columns.customer}</span>
                <span>{copy.columns.phone}</span>
                <span>{copy.columns.lastVisit}</span>
                <span>{copy.columns.added}</span>
                <span>{copy.columns.marketing}</span>
              </div>
            }
            renderRow={(customer) => <TableRow customer={customer} askUrl={imported && !customer.consent ? askUrl(customer) : null} />}
          />
        </section>
      ) : (
        <CustomerRows list={list} empty={copy.empty[filter]} renderRow={(customer) => <PhoneRow customer={customer} imported={imported} askUrl={imported && !customer.consent ? askUrl(customer) : null} />} />
      )}

      <button
        type="button"
        onClick={onAdd}
        aria-label={copy.add}
        className="fixed right-5 bottom-[106px] z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#eeff00] shadow-[0_8px_20px_rgba(5,13,31,0.22)] transition active:scale-95 motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 lg:hidden"
      >
        <img src={plus} alt="" aria-hidden="true" className="h-[22px] w-[22px]" />
      </button>
      {/* clears the round button on the last row */}
      <div aria-hidden="true" className="h-12 lg:hidden" />
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  // the row scrolls on phones: keep the picked one in view, also when the page opens on it
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active, children]);

  return (
    <button
      ref={ref}
      type="button"
      aria-pressed={active}
      data-goo-active={active}
      onClick={onClick}
      className={cn(
        'group font-body h-10 shrink-0 scroll-mx-4 whitespace-nowrap rounded-full border-[1.5px] border-[#dce2eb] bg-white px-4 text-[14px] font-semibold text-[#070b19] transition-colors hover:border-[#070b19]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#070b19]',
      )}
    >
      <span className={gooeyLabel}>{children}</span>
    </button>
  );
}

const pathOf = (customer: Customer) => `/app/customers/view/${customer.id}`;
// the link covers the whole row; the Ask button sits above it
const rowLink = 'after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-[#070b19]';

function TableRow({ customer, askUrl }: { customer: Customer; askUrl: string | null }) {
  return (
    <div className={cn(COLUMNS, 'font-body relative min-h-[57px] border-t border-[#dce2eb] py-2 text-[14px] text-[#4c5b73] transition-colors hover:bg-[#fdffe3]')}>
      <span className="flex min-w-0 items-center gap-2.5 pr-3">
        <Avatar name={customer.name} className="h-8 w-8 text-[12.8px]" />
        <Link to={pathOf(customer)} className={cn('truncate font-semibold text-[#070b19]', rowLink)}>
          {customer.name}
        </Link>
      </span>
      <span>{formatPhoneForDisplay(customer.phone)}</span>
      <span>{customer.lastVisitAt ? visitDay(customer.lastVisitAt) : copy.noVisits}</span>
      <span>{copy.source[customer.source]}</span>
      <span className="flex items-center justify-between gap-3">
        <ConsentPill agreed={customer.consent !== null} />
        {askUrl ? <AskButton name={customer.name} url={askUrl} /> : <img src={arrowRight} alt="" aria-hidden="true" className="h-4 w-4" />}
      </span>
    </div>
  );
}

function PhoneRow({ customer, imported, askUrl }: { customer: Customer; imported: boolean; askUrl: string | null }) {
  const line = imported ? copy.importedOn(shortDay(customer.addedAt)) : customer.lastVisitAt ? copy.lastVisit(visitDay(customer.lastVisitAt)) : copy.noVisits;
  return (
    <div className="font-body relative flex min-h-[61px] items-center gap-3 border-b border-[#dce2eb] py-2.5">
      <Avatar name={customer.name} className="h-10 w-10 text-[16px]" />
      <span className="min-w-0 flex-1">
        <Link to={pathOf(customer)} className={cn('block truncate text-[15px] font-semibold leading-[18px] text-[#070b19]', rowLink)}>
          {customer.name}
        </Link>
        <span className="mt-0.5 block text-[12px] leading-[15px] text-[#4c5b73]">{line}</span>
      </span>
      {askUrl ? <AskButton name={customer.name} url={askUrl} /> : <ConsentPill agreed={customer.consent !== null} />}
    </div>
  );
}

function AskButton({ name, url }: { name: string; url: string }) {
  return (
    <Button variant="outline" aria-label={copy.askLabel(firstName(name))} className="z-10 h-10 shrink-0 px-3.5 text-[14px] lg:h-10" onClick={() => window.open(url, '_blank', 'noopener')}>
      <ButtonIcon name="share" />
      <span className="xl:hidden">{copy.ask}</span>
      <span className="hidden xl:inline">{copy.askOnWhatsApp}</span>
    </Button>
  );
}
