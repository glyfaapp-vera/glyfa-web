import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { AdaptiveStepper } from '@/components/ui/AdaptiveStepper';
import { Button } from '@/components/ui/Button';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { costCopy as copy, stockCopy } from '@/data/stockCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import type { CommissionSettings } from '@/services/commissionTypes';
import { costTotal, stockApi, type CostLine, type StockItem } from '@/services/stockApi';
import { BookingSheet, DarkButton, Field, Icon } from '../customerBooking/BookingParts';
import { LoadFailed } from '../customers/LoadFailed';
import { formatNaira } from '../services/serviceRules';
import { amountText } from '../visit/jobRules';
import { ItemThumb } from './StockPage';
import { keepFor, levelOf, parseAmount } from './stockRules';
import addCircle from '@/assets/icons/solar-add-circle.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import closeCircle from '@/assets/icons/solar-close-circle.svg';
import user from '@/assets/icons/solar-user.svg';
import wallet from '@/assets/icons/solar-wallet.svg';

interface CostService {
  id: string;
  name: string;
  price: number;
  /** what the backend has as this service's materials, before itemising */
  materials: number;
}

/** the costs a visit has: the itemised lines, or the single amount saved before there were any */
export function useCosts(serviceId: string) {
  const [lines, setLines] = useState<CostLine[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setLines(await stockApi.listCosts(serviceId));
    } catch {
      setFailed(true);
    }
  }, [serviceId]);
  useEffect(() => {
    void load();
  }, [load]);
  return { lines, setLines, failed, retry: load };
}

// M-12.1: what one visit costs and what's left. saving a change also saves the total as the service's materials
export function ServiceCosts({ service, commission, onMaterials }: { service: CostService; commission: CommissionSettings | null; onMaterials: (total: number) => Promise<void> }) {
  const toast = useToast();
  const { lines, setLines, failed, retry } = useCosts(service.id);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const timing = useSkeletonTiming(!lines && !failed);
  // a single amount from before costs came from stock shows as its own line until something is itemised
  const legacy = lines !== null && lines.length === 0 && service.materials > 0;
  const total = lines && lines.length ? costTotal(lines) : service.materials;
  const keep = keepFor(service, total, commission);

  async function changed(next: CostLine[]) {
    setLines(next);
    const nextTotal = costTotal(next);
    if (nextTotal !== service.materials) await onMaterials(nextTotal).catch((error: unknown) => toast({ tone: 'error', title: stockCopy.failed, description: requestErrorMessage(error) }));
  }

  async function remove(line: CostLine | 'legacy') {
    const id = line === 'legacy' ? 'legacy' : line.id;
    setRemoving(id);
    try {
      if (line === 'legacy') await onMaterials(0);
      else await changed(await stockApi.removeCost(service.id, line.id));
      toast({ tone: 'success', title: copy.removed(line === 'legacy' ? copy.oldAmount : line.name.replace(/\s*\(.*\)$/, '')) });
    } catch (error) {
      toast({ tone: 'error', title: stockCopy.failed, description: requestErrorMessage(error) });
    }
    setRemoving(null);
  }

  const parts = [
    { key: 'materials', label: copy.materials, value: keep.materials, bar: 'bg-[#ccd1db]', dot: 'bg-[#ccd1db]' },
    { key: 'commission', label: copy.commission, value: keep.commission, bar: 'bg-[#8c94a8]', dot: 'bg-[#8c94a8]' },
    { key: 'keep', label: copy.youKeep, value: Math.max(0, keep.keep), bar: 'bg-[#eeff00]', dot: 'bg-[#eeff00]' },
  ];
  const sum = Math.max(1, parts.reduce((all, part) => all + part.value, 0));

  return (
    <div className="font-body flex flex-col gap-[18px]">
      <section className="relative flex flex-col gap-3 overflow-hidden rounded-[24px] bg-[#070b19] p-[18px] text-white">
        <span aria-hidden="true" className="pointer-events-none absolute -top-[150px] -right-[70px] h-[260px] w-[260px]">
          {[94, 66, 38, 10].map((inset) => (
            <span key={inset} className="absolute rounded-full border-[1.5px] border-white/[0.07]" style={{ inset }} />
          ))}
        </span>
        <div className="relative flex items-end justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium text-[#ccd1db]">{copy.keepAbout}</p>
            <p className={cn('font-head mt-0.5 text-[26px] leading-[31px] font-semibold tabular-nums', keep.keep < 0 && 'text-[#f97066]')}>{copy.keepValue(keep.keep < 0 ? `−${formatNaira(-keep.keep)}` : formatNaira(keep.keep), keep.percent)}</p>
          </div>
          <p className="shrink-0 text-[12px] text-[#ccd1db] italic">{copy.perVisit}</p>
        </div>
        <div className="relative flex h-2.5 gap-[3px]" aria-hidden="true">
          {parts.map((part) => (
            <span key={part.key} className={cn('h-full transition-[flex-grow] duration-700 ease-out motion-reduce:transition-none', part.bar)} style={{ flexGrow: part.value / sum, flexBasis: 0 }} />
          ))}
        </div>
        <dl className="relative grid grid-cols-3 gap-2">
          {parts.map((part) => (
            <div key={part.key}>
              <dt className="flex items-center gap-1.5 text-[12px] font-medium text-[#ccd1db]">
                <span className={cn('h-2 w-2 rounded-full', part.dot)} />
                {part.label}
              </dt>
              <dd className="mt-0.5 text-[15px] font-semibold tabular-nums">{formatNaira(part.value)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[13px] font-medium text-[#666666]">{copy.uses}</h2>
          <span className="text-[12px] text-[#666666] italic">{copy.fromStock}</span>
        </div>
        {failed ? (
          <LoadFailed message={stockCopy.loadFailed} retryLabel={stockCopy.retry} onRetry={() => void retry()} />
        ) : !lines ? (
          timing.showSkeleton && <ListRowsSkeleton rows={2} withPill={false} />
        ) : (
          <ul className="overflow-hidden rounded-[24px] bg-white shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
            {legacy && <CostRow icon={<span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#f4f5f7]"><Icon src={wallet} className="h-5 w-5" /></span>} title={copy.oldAmount} line={copy.oldAmountLine} amount={service.materials} busy={removing === 'legacy'} onRemove={() => void remove('legacy')} />}
            {lines.map((line) => (
              <CostRow
                key={line.id}
                icon={line.kind === 'stock' ? <ItemThumb /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#f4f5f7]"><Icon src={wallet} className="h-5 w-5" /></span>}
                title={line.name.replace(/\s*\(.*\)$/, '')}
                line={line.kind === 'stock' ? copy.lineMath(amountText({ amount: line.perVisit, unit: line.unit, units: line.units }), formatNaira(line.costEach)) : copy.oneOff}
                amount={line.kind === 'stock' ? Math.round(line.perVisit * line.costEach) : line.amount}
                busy={removing === line.id}
                onRemove={() => void remove(line)}
              />
            ))}
            {!legacy && lines.length === 0 && <li className="px-4 py-3.5 text-[13px] text-[#666666]">{copy.noCosts}</li>}
            <li className="border-t border-[#e2e4e9] first:border-t-0">
              <button type="button" onClick={() => setAdding(true)} className="flex w-full items-center gap-2 px-4 py-[13px] text-left text-[14px] font-semibold text-[#070b19] transition-colors hover:bg-[#f9fafb] focus-visible:bg-[#f9fafb] focus-visible:outline-none">
                <Icon src={addCircle} />
                {copy.add}
              </button>
            </li>
          </ul>
        )}
      </section>

      <p className="flex gap-2.5 text-[13px] leading-[18px] text-[#666666] italic">
        <Icon src={user} className="mt-px h-4 w-4 opacity-70" />
        <span>
          {keep.rateOf ? copy.note(keep.rateOf.name, keep.rateOf.rate).replace(/Commission\.$/, '') : copy.noteOwner}
          {keep.rateOf && (
            <Link to="/app/commission/margins" className="font-semibold text-[#0e7c86] not-italic underline-offset-2 hover:underline">
              {copy.commissionLink}
            </Link>
          )}
          {keep.rateOf && '.'}
        </span>
      </p>

      {adding && (
        <AddCostSheet
          service={service}
          onClose={() => setAdding(false)}
          onAdded={async (next) => {
            setAdding(false);
            await changed(next);
          }}
          keepOld={legacy ? service.materials : 0}
        />
      )}
    </div>
  );
}

function CostRow({ icon, title, line, amount, busy, onRemove }: { icon: React.ReactNode; title: string; line: string; amount: number; busy: boolean; onRemove: () => void }) {
  return (
    <li className="flex items-center gap-3 border-t border-[#e2e4e9] py-[13px] pr-2 pl-4 first:border-t-0 motion-safe:animate-step">
      {icon}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-[#070b19]">{title}</p>
        <p className="mt-0.5 truncate text-[13px] text-[#666666]">{line}</p>
      </div>
      <span className="text-[14px] font-semibold text-[#070b19] tabular-nums">{formatNaira(amount)}</span>
      <Button variant="outline" aria-label={copy.remove(title)} title={copy.remove(title)} loading={busy} className="h-8 w-8 rounded-full border-0 bg-transparent px-0 lg:h-8" onClick={onRemove}>
        <Icon src={closeCircle} className="h-4 w-4 opacity-50" />
      </Button>
    </li>
  );
}

// M-12.2: from stock with how much a visit takes, or a one-off amount
function AddCostSheet({ service, keepOld, onClose, onAdded }: { service: CostService; keepOld: number; onClose: () => void; onAdded: (lines: CostLine[]) => Promise<void> }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [items, setItems] = useState<StockItem[] | null>(null);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<StockItem | null>(null);
  const [perVisit, setPerVisit] = useState(1);
  const [oneOff, setOneOff] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const a = copy.addSheet;

  useEffect(() => {
    let cancelled = false;
    stockApi.listItems().then(
      (list) => {
        if (cancelled) return;
        setItems(list);
        const first = list[0];
        if (first) {
          setPicked(first);
          setPerVisit(first.step < 1 ? 0.5 : 1);
        }
      },
      () => !cancelled && setItems([]),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const shown = useMemo(() => (items ?? []).filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 5), [items, query]);

  async function add() {
    const cost = parseAmount(amount);
    if (oneOff ? !name.trim() || !cost : !picked) {
      setError(oneOff ? a.needOneOff : a.pickOne);
      return;
    }
    setSaving(true);
    try {
      // an amount saved before itemising stays, as its own line
      if (keepOld > 0) await stockApi.addCost(service.id, { kind: 'other', name: copy.oldAmount, amount: keepOld });
      const lines = oneOff ? await stockApi.addCost(service.id, { kind: 'other', name, amount: Math.round(cost!) }) : await stockApi.addCost(service.id, { kind: 'stock', itemId: picked!.id, perVisit });
      toast({ tone: 'success', title: a.added(oneOff ? name.trim() : picked!.name.replace(/\s*\(.*\)$/, '')) });
      await onAdded(lines);
    } catch (failure) {
      toast({ tone: 'error', title: stockCopy.failed, description: requestErrorMessage(failure) });
      setSaving(false);
    }
  }

  return (
    <BookingSheet title={a.title} onClose={onClose}>
      <div className="font-body flex flex-col gap-3">
        <p className="font-head text-[22px] leading-[33px] font-semibold text-[#070b19]">{a.title}</p>
        {oneOff ? (
          <div key="one-off" className="flex flex-col gap-3 motion-safe:animate-step">
            <Field label={a.oneOffName} error={error ?? undefined}>
              {(props) => <input {...props} value={name} maxLength={60} placeholder={a.oneOffPlaceholder} onChange={(event) => (setName(event.target.value), setError(null))} />}
            </Field>
            <Field label={a.oneOffAmount} prefix="₦">
              {(props) => <input {...props} value={amount} inputMode="numeric" placeholder="0" onChange={(event) => (setAmount(event.target.value.replace(/[^\d,]/g, '')), setError(null))} />}
            </Field>
          </div>
        ) : (
          <div key="stock" className="flex flex-col gap-3 motion-safe:animate-step">
            <label className="sr-only" htmlFor="stock-search">
              {a.search}
            </label>
            <input
              id="stock-search"
              value={query}
              placeholder={a.search}
              onChange={(event) => setQuery(event.target.value)}
              className="h-[46px] rounded-[16px] border border-[#e2e4e9] bg-white px-4 text-[15px] text-[#070b19] transition-colors outline-none placeholder:text-[#a6abb2] focus:border-[1.5px] focus:border-[#070b19]"
            />
            {!items ? (
              <ListRowsSkeleton rows={2} withPill={false} />
            ) : shown.length === 0 ? (
              <p className="text-[13px] text-[#666666]">{a.noStock}</p>
            ) : (
              <div role="radiogroup" aria-label={a.title} className="flex max-h-[232px] flex-col gap-1.5 overflow-y-auto">
                {shown.map((item) => {
                  const on = picked?.id === item.id;
                  const out = levelOf(item) === 'out';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => (setPicked(item), setPerVisit(item.step < 1 ? 0.5 : 1), setError(null))}
                      className={cn('flex items-center gap-3 rounded-[16px] px-3.5 py-3 text-left transition-[background-color,border-color] duration-200 focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none', on ? 'border-[1.5px] border-[#070b19] bg-[#faffcc]' : 'border-[1.5px] border-transparent hover:bg-[#f9fafb]')}
                    >
                      <ItemThumb />
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-semibold text-[#070b19]">{item.name.replace(/\s*\(.*\)$/, '')}</span>
                        <span className="mt-0.5 block text-[12px] text-[#666666]">{a.itemLine(formatNaira(item.costEach), item.unit, out ? a.outLeft : a.left(String(item.amount)))}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            {picked && (
              <div className="flex items-center gap-2.5 rounded-[16px] border border-[#e2e4e9] py-2 pr-2 pl-3.5">
                <span className="flex-1 text-[14px] font-medium text-[#070b19]">{a.perVisit}</span>
                <AdaptiveStepper label={a.perVisit} value={perVisit} step={picked.step} min={picked.step} max={picked.step < 1 ? 10 : 50} valueWidth={84} format={(value) => amountText({ amount: value, unit: picked.unit, units: picked.units })} onChange={setPerVisit} />
              </div>
            )}
            {picked && <p className="-mt-1 text-right text-[13px] font-medium text-[#666666] tabular-nums">{a.equals(formatNaira(Math.round(perVisit * picked.costEach)))}</p>}
            {error && <p className="text-[13px] text-[#bf2626]">{error}</p>}
          </div>
        )}
        {oneOff ? (
          <button type="button" onClick={() => (setOneOff(false), setError(null))} className={linkClass}>
            {a.fromStockLink}
          </button>
        ) : (
          <p className="self-center text-center text-[13px] font-semibold text-[#666666]">
            {a.notInStock}{' '}
            <button type="button" onClick={() => navigate('/app/stock', { state: { add: true } })} className={linkClass}>
              {a.toStock}
            </button>
            {a.or}{' '}
            <button type="button" onClick={() => (setOneOff(true), setError(null))} className={linkClass}>
              {a.oneOffLink}
            </button>
          </p>
        )}
        <DarkButton fullWidth loading={saving} onClick={() => void add()}>
          <Icon src={checkCircle} className="h-[18px] w-[18px] invert" />
          {a.add(service.name)}
        </DarkButton>
      </div>
    </BookingSheet>
  );
}

const linkClass = 'rounded-[6px] text-[13px] font-semibold text-[#666666] underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none';
