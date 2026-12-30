import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { Button } from '@/components/ui/Button';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { SearchField } from '@/components/ui/SearchField';
import { Switch } from '@/components/ui/Switch';
import { useToast } from '@/components/ui/Toast';
import { customerCopy, customerListCopy as copy } from '@/data/customerCopy';
import { useServerList } from '@/hooks/usePagedList';
import { cn } from '@/lib/cn';
import { checkNigerianPhone, formatPhoneForDisplay } from '@/lib/phone';
import { shrinkPhoto } from '@/lib/photo';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { AuthApiError } from '@/services/authTypes';
import { customerApi, type Customer, type CustomerFilter, type CustomerSort, type CustomerStats } from '@/services/customerApi';
import { whatsAppLink } from '../calendar/visitRules';
import { BookingSheet, DarkButton, Field, Icon } from '../customerBooking/BookingParts';
import { formatPhoneTyping } from '../customerBooking/bookingRules';
import { formatNaira } from '../services/serviceRules';
import { Avatar, CustomerRows } from './CustomerParts';
import { firstName, gapText, isLapsed, isNewCustomer, isRegular, lastSeen, weeksSince } from './customerRules';
import add from '@/assets/icons/solar-add-circle.svg';
import chat from '@/assets/icons/solar-chat-round-dots.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import chevronRight from '@/assets/icons/solar-chevron-right.svg';
import clock from '@/assets/icons/solar-clock-circle.svg';
import download from '@/assets/icons/download.svg';
import share from '@/assets/icons/solar-share.svg';
import upload from '@/assets/icons/solar-upload.svg';
import emptyArt from '@/assets/illustrations/no-customers.svg';

const CHIPS: readonly CustomerFilter[] = ['all', 'regulars', 'new', 'lapsed'];
/** M-38's links (an import's "mark who agreed") can still open these */
const OTHER: readonly CustomerFilter[] = ['agreed', 'not-agreed', 'imported'];
const COLS = 'grid-cols-[minmax(0,1.6fr)_150px_70px_120px_110px]';

// M-06.1, 06.2, 06.4, 06.6 and the add sheet (06.5). the customer's page is CustomerPage
export function CustomerList({ onImport, onMarketingList, selectedId, panel }: { onImport: () => void; onMarketingList: () => void; selectedId?: string; panel?: ReactNode }) {
  const desktop = useIsDesktop();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const requested = params.get('show') as CustomerFilter | null;
  const filter = requested && [...CHIPS, ...OTHER].includes(requested) ? requested : 'all';
  const [sort, setSort] = useState<CustomerSort>('recent');
  const [stats, setStats] = useState<CustomerStats | null>(null);
  const [adding, setAdding] = useState<{ name: string; phone: string } | null>(null);
  const [messaging, setMessaging] = useState(false);
  const [changes, setChanges] = useState(0);
  const list = useServerList<Customer>((input) => customerApi.listCustomers({ ...input, filter, sort }), `${filter}|${sort}|${changes}`);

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
  }, [changes]);

  function pick(next: CustomerFilter) {
    setParams(next === 'all' ? {} : { show: next }, { replace: true });
    list.goToPage(1);
  }

  const searching = list.query.trim() !== '';
  const open = (customer: Customer) => navigate(`/app/customers/view/${customer.id}`);

  // M-06.6: nobody yet
  if (stats?.customers === 0 && !searching) {
    return (
      <>
        <Empty onImport={onImport} onAdd={() => setAdding({ name: '', phone: '' })} />
        {adding && <AddSheet initial={adding} onImport={onImport} onClose={() => setAdding(null)} onAdded={(customer) => (setAdding(null), setChanges((n) => n + 1), open(customer))} />}
      </>
    );
  }

  // what's typed in search goes into the add sheet: a number as the phone, anything else as the name
  const fromSearch = () => {
    const query = list.query.trim();
    return /\d{4,}/.test(query) ? { name: '', phone: formatPhoneTyping(query) } : { name: query, phone: '' };
  };

  const lapsed = filter === 'lapsed';
  const notHere = searching && (
    <button
      type="button"
      onClick={() => setAdding(fromSearch())}
      className="font-body flex w-full items-center gap-3 rounded-[20px] bg-[#f4f5f7] px-[18px] py-4 text-left transition-colors hover:bg-[#eceef1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white">
        <Icon src={add} className="h-5 w-5" />
      </span>
      <span>
        <span className="block text-[14px] font-semibold text-[#070b19]">{copy.notHere}</span>
        <span className="mt-0.5 block text-[13px] text-[#666666]">{copy.notHereLine}</span>
      </span>
    </button>
  );

  return (
    <div className="font-body flex flex-col gap-5 pb-28 lg:gap-5 lg:pt-2 lg:pb-6">
      {!(searching && !desktop) && (
        <>
          <BackLink label={copy.back} onClick={() => navigate('/app/more')} className="lg:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 tabIndex={-1} className="font-head text-[28px] leading-[42px] font-semibold text-[#070b19] outline-none lg:text-[32px] lg:leading-[48px]">
                {copy.title}
              </h1>
              {/* keeps its line while the count loads */}
              <p className="mt-0.5 text-[13px] text-[#666666] lg:text-[15px]">{stats ? copy.people(stats.customers) : ' '}</p>
            </div>
            <div className="flex shrink-0 gap-2.5">
              <Button variant="outline" aria-label={copy.marketingList} title={copy.marketingList} className="h-[38px] w-[38px] rounded-[14px] border border-[#e2e4e9] px-0 lg:h-11 lg:w-auto lg:px-4" onClick={onMarketingList}>
                <Icon src={download} />
                <span className="hidden lg:inline">{copy.marketingList}</span>
              </Button>
              <Button variant="outline" className={cn(darkButtonClass, 'h-[38px] rounded-[14px] px-3.5 text-[14px] lg:h-11 lg:px-5 lg:text-[15px]')} onClick={() => setAdding({ name: '', phone: '' })}>
                <Icon src={add} />
                {copy.add}
              </Button>
            </div>
          </div>
        </>
      )}

      {searching && !desktop && <BackLink label={copy.title} onClick={() => list.setQuery('')} />}
      <SearchField value={list.query} onChange={list.setQuery} label={copy.search} />

      {searching && !desktop ? (
        <p className="text-[13px] font-medium text-[#666666]">{list.page ? copy.results(list.page.total) : ' '}</p>
      ) : (
        <div role="group" aria-label={copy.title} className="relative -mx-5 flex gap-2 overflow-x-auto px-5 py-0.5 [scrollbar-width:none] lg:mx-0 lg:px-0">
          <GooeyPill activeKey={filter} fill="bg-[#070b19]" />
          {[...CHIPS, ...(OTHER.includes(filter) ? [filter] : [])].map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === filter}
              data-goo-active={option === filter}
              onClick={() => pick(option)}
              className={cn(
                'group h-9 shrink-0 rounded-full border px-4 text-[13px] whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2',
                option === filter ? 'border-transparent font-semibold text-white' : 'border-[#e2e4e9] bg-white font-medium text-[#666666] hover:border-[#070b19]',
              )}
            >
              <span className={gooeyLabel}>{customerFilterLabel(option)}</span>
            </button>
          ))}
        </div>
      )}

      {lapsed && !searching && stats?.lapsed ? <LapsedBanner count={stats.lapsed} offers={stats.lapsedWithOffers ?? 0} onMessage={() => setMessaging(true)} /> : null}

      {!searching && !lapsed && !desktop && (
        <div className="flex items-center justify-between text-[13px] text-[#666666]">
          <span className="font-medium">{sort === 'recent' ? copy.recent : copy.byName}</span>
          <button type="button" onClick={() => setSort(sort === 'recent' ? 'name' : 'recent')} className="rounded font-medium hover:text-[#070b19] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
            {sort === 'recent' ? copy.sortRecent : copy.sortName}
          </button>
        </div>
      )}

      {desktop ? (
        panel ? (
          <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_364px]">
            <CustomerTable list={list} filter={filter} selectedId={selectedId} compact onOpen={(customer) => navigate(`/app/customers/view/${customer.id}`, { replace: true })} />
            <div className="xl:sticky xl:top-6">{panel}</div>
          </div>
        ) : (
          <CustomerTable list={list} filter={filter} onOpen={open} />
        )
      ) : (
        <CustomerRows
          list={list}
          empty={emptyText(filter)}
          className="overflow-hidden rounded-[24px] bg-white shadow-[0_6px_20px_rgba(0,26,51,0.06)] [&>li+li]:border-t [&>li+li]:border-[#e2e4e9]"
          renderRow={(customer) => <PhoneRow customer={customer} lapsed={lapsed} searching={searching} onOpen={() => open(customer)} />}
        />
      )}
      {notHere}

      {adding && (
        <AddSheet
          initial={adding}
          onImport={onImport}
          onClose={() => setAdding(null)}
          onAdded={(customer) => {
            setAdding(null);
            list.setQuery('');
            setChanges((n) => n + 1);
            open(customer);
          }}
        />
      )}
      {messaging && <MessageSheet onClose={() => setMessaging(false)} />}
    </div>
  );
}

const customerFilterLabel = (filter: CustomerFilter) => customerCopy.list.filters[filter];
const emptyText = (filter: CustomerFilter) => customerCopy.list.empty[filter];

/** the pill beside a name */
function Badge({ customer, lapsed }: { customer: Customer; lapsed: boolean }) {
  if (lapsed) return customer.consent ? null : <span className="shrink-0 rounded-full bg-[#f4f5f7] px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#070b19]">{copy.noOffersPill}</span>;
  if (isRegular(customer)) return <span className="shrink-0 rounded-full bg-[#eeff00] px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#070b19]">{copy.regular}</span>;
  if (isNewCustomer(customer)) return <span className="shrink-0 rounded-full bg-[#f4f5f7] px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#070b19]">{copy.isNew}</span>;
  return null;
}

/** "12 visits · last 2 weeks ago", "1 visit · yesterday" */
function visitLine(customer: Customer) {
  if (!customer.lastVisitAt) return copy.line(customer.visitCount, null);
  const seen = lastSeen(customer.lastVisitAt);
  // the design says "last" only before weeks ("last 2 weeks ago", but "yesterday" and "9 weeks ago")
  return seen.endsWith('weeks ago') && !isLapsed(customer) ? copy.line(customer.visitCount, seen) : copy.lineRecent(customer.visitCount, seen);
}

function PhoneRow({ customer, lapsed, searching, onOpen }: { customer: Customer; lapsed: boolean; searching: boolean; onOpen: () => void }) {
  const weeks = customer.lastVisitAt ? weeksSince(customer.lastVisitAt) : null;
  const line = searching
    ? copy.searchLine(formatPhoneForDisplay(customer.phone), customer.visitCount)
    : lapsed
      ? [customer.visitCount === null ? null : `${customer.visitCount} visits`, customer.consent ? (customer.usualGapDays ? copy.usuallyEvery(gapText(customer.usualGapDays)) : null) : copy.noOffers].filter(Boolean).join(' · ')
      : visitLine(customer);
  return (
    <button type="button" onClick={onOpen} aria-label={copy.open(customer.name)} className="flex w-full items-center gap-3 px-[18px] py-3.5 text-left transition-colors hover:bg-[#f9fafb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-inset">
      <Avatar name={customer.name} photo={customer.photoUrl} className="h-10 w-10 text-[15px]" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold text-[#070b19]">{customer.name}</span>
        <span className="mt-[3px] block truncate text-[13px] text-[#666666]">{line}</span>
      </span>
      {lapsed && !searching && weeks !== null ? (
        <span className="shrink-0 text-[13px] font-semibold text-[#d93a3a]">{copy.weeksShort(weeks)}</span>
      ) : (
        <>
          {!searching && <Badge customer={customer} lapsed={false} />}
          {!searching && <Icon src={chevronRight} />}
        </>
      )}
    </button>
  );
}

/** desktop: the list as a table. CustomerPage shows it beside the open customer */
export function CustomerTable({ list, filter, selectedId, compact = false, onOpen }: { list: ReturnType<typeof useServerList<Customer>>; filter: CustomerFilter; selectedId?: string; compact?: boolean; onOpen: (customer: Customer) => void }) {
  const lapsed = filter === 'lapsed';
  const cols = compact ? 'grid-cols-[minmax(0,1.6fr)_130px_56px_110px_96px]' : COLS;
  return (
    <section className="overflow-hidden rounded-[24px] bg-white">
      <CustomerRows
        list={list}
        empty={emptyText(filter)}
        pagerClassName="mt-0 border-t border-[#e2e4e9] px-5 py-3"
        className="[&>li]:border-t [&>li]:border-[#e2e4e9]"
        header={
          <div aria-hidden="true" className={cn('grid h-[39px] items-center gap-3 px-[18px] text-[12px] font-medium text-[#666666]', cols)}>
            <span>{copy.columns.name}</span>
            <span>{copy.columns.phone}</span>
            <span>{copy.columns.visits}</span>
            <span>{copy.columns.lastVisit}</span>
            <span>{lapsed ? copy.columns.gap : copy.columns.spent}</span>
          </div>
        }
        renderRow={(customer) => {
          const selected = customer.id === selectedId;
          const seen = customer.lastVisitAt ? lastSeen(customer.lastVisitAt) : '—';
          return (
            <button
              type="button"
              onClick={() => onOpen(customer)}
              aria-current={selected ? 'true' : undefined}
              aria-label={copy.open(customer.name)}
              className={cn(
                'grid h-[61px] w-full items-center gap-3 px-[18px] text-left text-[14px] text-[#070b19] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-inset',
                cols,
                selected ? 'bg-[#faffcc]' : 'hover:bg-[#f9fafb]',
              )}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Avatar name={customer.name} photo={customer.photoUrl} className="h-9 w-9 shrink-0 text-[14px]" />
                <span className="truncate text-[15px] font-semibold">{customer.name}</span>
                <Badge customer={customer} lapsed={lapsed} />
              </span>
              <span className="truncate">{formatPhoneForDisplay(customer.phone)}</span>
              <span>{customer.visitCount ?? '—'}</span>
              <span className="truncate">{seen.charAt(0).toUpperCase() + seen.slice(1)}</span>
              <span className={cn('truncate', !lapsed && 'font-semibold')}>
                {lapsed ? (customer.usualGapDays ? copy.usually(gapText(customer.usualGapDays).replace('weeks', 'wks').replace('week', 'wk')) : '—') : customer.spent === null ? '—' : formatNaira(customer.spent)}
              </span>
            </button>
          );
        }}
      />
    </section>
  );
}

// M-06.4: who hasn't been back, and a nudge to the ones who said yes to offers
function LapsedBanner({ count, offers, onMessage }: { count: number; offers: number; onMessage: () => void }) {
  return (
    <section className="flex flex-col gap-3 rounded-[24px] bg-[#faffcc] p-[18px] lg:flex-row lg:items-center lg:gap-6">
      <div className="flex-1">
        <p className="flex items-center gap-2.5 text-[15px] font-semibold text-[#070b19]">
          <Icon src={clock} className="h-5 w-5" />
          {copy.lapsed.title(count)}
        </p>
        <p className="mt-2 text-[13px] leading-[18px] text-[#666666]">{copy.lapsed.body(offers)}</p>
      </div>
      {offers > 0 && (
        <DarkButton fullWidth className="lg:w-auto" onClick={onMessage}>
          <Icon src={chat} />
          {copy.lapsed.message(offers)}
        </DarkButton>
      )}
    </section>
  );
}

// TODO(design): "Message the 9" doesn't say what it opens. one WhatsApp chat per person, with the message ready
function MessageSheet({ onClose }: { onClose: () => void }) {
  const { business } = useAppData();
  const [people, setPeople] = useState<Customer[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    customerApi
      .listLapsedWithOffers()
      .then((next) => !cancelled && setPeople(next))
      .catch(() => !cancelled && setPeople([]));
    return () => {
      cancelled = true;
    };
  }, []);
  const name = business.profile.name ?? business.ownerName;
  const link = business.bookingPageUrl ?? '';
  return (
    <BookingSheet title={copy.lapsed.sheetTitle} onClose={onClose}>
      <p className="font-head mt-1 text-[22px] leading-[33px] font-semibold text-[#070b19]">{copy.lapsed.sheetTitle}</p>
      <p className="font-body text-[14px] leading-5 text-[#666666]">{copy.lapsed.sheetLine}</p>
      <ul className="font-body max-h-[50dvh] overflow-y-auto rounded-[20px] border border-[#e2e4e9]">
        {(people ?? []).map((person, index) => (
          <li key={person.id} className={cn('flex items-center gap-3 px-4 py-3', index > 0 && 'border-t border-[#e2e4e9]')}>
            <Avatar name={person.name} className="h-9 w-9 text-[14px]" />
            <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[#070b19]">{person.name}</span>
            <a
              href={`${whatsAppLink(person.phone)}?text=${encodeURIComponent(copy.lapsed.text(firstName(person.name), name, link))}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={copy.lapsed.send(person.name)}
              className="flex h-9 items-center gap-1.5 rounded-[12px] border border-[#e2e4e9] px-3 text-[13px] font-semibold text-[#070b19] transition-colors hover:border-[#070b19] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]"
            >
              <Icon src={chat} className="h-4 w-4" />
              WhatsApp
            </a>
          </li>
        ))}
      </ul>
    </BookingSheet>
  );
}

// M-06.6
function Empty({ onImport, onAdd }: { onImport: () => void; onAdd: () => void }) {
  const navigate = useNavigate();
  return (
    <div className="font-body mx-auto flex w-full max-w-[420px] flex-col items-center gap-4 pt-16 pb-28 text-center">
      <img src={emptyArt} alt="" className="h-[140px] w-[200px]" />
      <h1 tabIndex={-1} className="font-head text-[22px] leading-[33px] font-semibold text-[#070b19] outline-none">
        {copy.empty.title}
      </h1>
      <p className="text-[14px] leading-5 text-[#666666]">{copy.empty.body}</p>
      <div className="mt-2 flex w-full flex-col gap-3">
        <DarkButton fullWidth onClick={onImport}>
          <Icon src={upload} />
          {copy.empty.import}
        </DarkButton>
        <Button variant="outline" fullWidth className="h-[46px] rounded-[16px] border border-[#e2e4e9] lg:h-[46px]" onClick={() => navigate('/app/booking-link')}>
          <Icon src={share} />
          {copy.empty.share}
        </Button>
        <button type="button" onClick={onAdd} className="mt-1 self-center rounded text-[14px] font-semibold text-[#070b19] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
          {copy.addSheet.title}
        </button>
      </div>
    </div>
  );
}

// M-06.5
function AddSheet({ initial, onImport, onClose, onAdded }: { initial: { name: string; phone: string }; onImport: () => void; onClose: () => void; onAdded: (customer: Customer) => void }) {
  const toast = useToast();
  const [name, setName] = useState(initial.name);
  const [phone, setPhone] = useState(initial.phone);
  const [note, setNote] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [taken, setTaken] = useState(false);
  const [saving, setSaving] = useState(false);
  const checked = checkNigerianPhone(phone);
  const nameError = tried && !name.trim() ? copy.addSheet.errors.name : undefined;
  const phoneError = taken ? copy.addSheet.errors.taken : tried && !checked.ok ? (checked.reason === 'too-short' ? copy.addSheet.errors.phoneShort : copy.addSheet.errors.phoneInvalid) : undefined;

  async function submit() {
    setTried(true);
    if (!name.trim() || !checked.ok) return;
    setSaving(true);
    try {
      const customer = await customerApi.addCustomer({ name: name.trim(), phone: checked.e164, note: note.trim(), agreed, photo });
      toast({ tone: 'success', title: copy.addSheet.added(firstName(customer.name)) });
      onAdded(customer);
    } catch (error) {
      if (error instanceof AuthApiError && error.code === 'already-registered') setTaken(true);
      else toast({ tone: 'error', title: copy.addSheet.failed, description: requestErrorMessage(error) });
      setSaving(false);
    }
  }

  return (
    <BookingSheet title={copy.addSheet.title} onClose={onClose} className="lg:w-[390px]">
      <form
        noValidate
        className="font-body flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <p className="font-head text-[22px] leading-[33px] font-semibold text-[#070b19]">{copy.addSheet.title}</p>
        {customerApi.canPhoto && <PhotoPick photo={photo} onChange={setPhoto} />}
        <Field label={copy.addSheet.name} error={nameError}>
          {(props) => <input {...props} autoComplete="off" maxLength={200} value={name} onChange={(event) => setName(event.target.value)} />}
        </Field>
        <Field label={copy.addSheet.phone} error={phoneError} prefix={copy.addSheet.country}>
          {(props) => (
            <input
              {...props}
              type="tel"
              inputMode="tel"
              autoComplete="off"
              value={phone}
              onChange={(event) => {
                setPhone(formatPhoneTyping(event.target.value));
                setTaken(false);
              }}
            />
          )}
        </Field>
        <Field label={copy.addSheet.note}>
          {(props) => <input {...props} autoComplete="off" maxLength={300} placeholder={copy.addSheet.notePlaceholder} value={note} onChange={(event) => setNote(event.target.value)} />}
        </Field>
        <div className="flex items-center gap-3 rounded-[20px] bg-[#f4f5f7] px-4 py-3.5">
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-[#070b19]">{copy.addSheet.agreed}</p>
            <p className="mt-0.5 text-[13px] text-[#666666]">{copy.addSheet.agreedLine}</p>
          </div>
          <Switch size="xl" whiteKnob checked={agreed} label={copy.addSheet.agreed} onChange={setAgreed} />
        </div>
        <DarkButton type="submit" fullWidth loading={saving}>
          <Icon src={checkCircle} />
          {copy.addSheet.submit(firstName(name))}
        </DarkButton>
        {/* TODO(design): M-06 only shows importing on the empty page; kept here so it can still be found */}
        <button type="button" onClick={onImport} className="self-center rounded text-[14px] font-semibold text-[#070b19] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
          {copy.addSheet.import}
        </button>
      </form>
    </BookingSheet>
  );
}

/** M-06.5: an optional photo, round, beside what it's for */
function PhotoPick({ photo, onChange }: { photo: string | null; onChange: (photo: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function pick(file: File | undefined) {
    if (!file) return;
    setFailed(false);
    setBusy(true);
    try {
      onChange(await shrinkPhoto(file, 512));
    } catch {
      setFailed(true);
    }
    setBusy(false);
    if (input.current) input.current.value = '';
  }

  return (
    <div className="flex items-center gap-3.5">
      <button
        type="button"
        aria-label={photo ? copy.addSheet.photoChange : copy.addSheet.photo}
        disabled={busy}
        onClick={() => input.current?.click()}
        className={cn(
          'flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#b2b2b8] bg-[#f4f5f7] transition-colors hover:border-[#070b19] focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none',
          busy && 'animate-pulse',
        )}
      >
        {photo ? <img src={photo} alt="" className="h-full w-full object-cover motion-safe:animate-dialog-pop" /> : <Icon src={upload} className="h-5 w-5" />}
      </button>
      <div className="min-w-0">
        <p className="text-[14px] font-semibold text-[#070b19]">{copy.addSheet.photo}</p>
        <p className={cn('mt-0.5 text-[12px]', failed ? 'text-[#bf2626]' : 'text-[#666666]')}>{failed ? copy.addSheet.photoFailed : copy.addSheet.photoLine}</p>
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => void pick(event.target.files?.[0])} />
    </div>
  );
}
