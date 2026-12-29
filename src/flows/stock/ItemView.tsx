import { useCallback, useEffect, useRef, useState } from 'react';
import { BackLink } from '@/components/app/BackLink';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { stockCopy as copy } from '@/data/stockCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { stockApi, type StockEvent, type StockItem } from '@/services/stockApi';
import { BookingSheet, DarkButton, Field, Icon } from '../customerBooking/BookingParts';
import { LoadFailed } from '../customers/LoadFailed';
import { formatNaira } from '../services/serviceRules';
import { amountText } from '../visit/jobRules';
import { dayOf, whenSaid } from '../visit/visitRules';
import { daysText, levelOf, parseAmount } from './stockRules';
import addCircle from '@/assets/icons/solar-add-circle.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import restart from '@/assets/icons/solar-restart.svg';

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// M-07.2: one item. a page on phones, beside the list on desktop
export function ItemView({ id, layout, onBack, onChange }: { id: string; layout: 'page' | 'panel'; onBack: () => void; onChange: (item: StockItem) => void }) {
  const toast = useToast();
  const [data, setData] = useState<{ item: StockItem; events: StockEvent[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [restocking, setRestocking] = useState(false);
  const [bump, setBump] = useState<'up' | 'down' | null>(null);
  const timing = useSkeletonTiming(!data && !failed);
  // taps on − and + add up, then save together, so fast taps don't race
  const pending = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData(await stockApi.getItem(id));
    } catch {
      setFailed(true);
    }
  }, [id]);

  useEffect(() => {
    void load();
    return () => window.clearTimeout(timer.current);
  }, [load]);

  function step(direction: 1 | -1) {
    if (!data) return;
    const { item } = data;
    const next = Math.max(0, item.amount + direction * item.step);
    if (next === item.amount) return;
    pending.current += next - item.amount;
    setData({ ...data, item: { ...item, amount: next } });
    setBump(direction > 0 ? 'up' : 'down');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const change = pending.current;
      pending.current = 0;
      void stockApi.adjust(id, change).then(
        (saved) => {
          onChange(saved);
          void stockApi.getItem(id).then(setData, () => undefined);
        },
        (error: unknown) => {
          toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
          void load();
        },
      );
    }, 700);
  }

  const back = layout === 'page' ? <BackLink label={copy.item.back} onClick={onBack} /> : null;
  if (failed) {
    return (
      <div className="font-body flex flex-col gap-[18px]">
        {back}
        <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={() => void load()} />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="font-body flex flex-col gap-[18px]">
        {back}
        {timing.showSkeleton && <ListRowsSkeleton rows={3} withPill={false} />}
      </div>
    );
  }

  const { item, events } = data;
  const level = levelOf(item);
  const round = 'flex h-10 w-10 items-center justify-center rounded-full border border-[#8c94a8] text-[20px] font-medium text-white transition-[background-color,transform] hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none active:scale-90 disabled:opacity-40 motion-reduce:active:scale-100';
  const footer = (
    <>
      <div className="min-w-0 flex-1">
        <p className={cn('text-[14px] font-semibold', level === 'ok' ? 'text-[#070b19]' : 'text-[#d63030]')}>{copy.item.left(amountText(item))}</p>
        <p className="mt-0.5 text-[12px] text-[#666666] italic">{item.daysLeft ? copy.item.rate(daysText(item.daysLeft)) : copy.item.noRate}</p>
      </div>
      <DarkButton onClick={() => setRestocking(true)}>
        <Icon src={restart} className="h-[18px] w-[18px] invert" />
        {copy.item.restock}
      </DarkButton>
    </>
  );

  return (
    <div className={cn('font-body flex flex-col gap-[18px]', layout === 'page' ? 'animate-step pb-32' : 'motion-safe:animate-step')}>
      {back}
      <h1 tabIndex={-1} className="font-head text-[24px] leading-[36px] font-semibold text-[#070b19] outline-none lg:text-[24px]">
        {item.name.replace(/\s*\(.*\)$/, '')}
      </h1>

      <section className="relative flex items-center gap-3 overflow-hidden rounded-[24px] bg-[#070b19] p-[18px] text-white">
        <span aria-hidden="true" className="pointer-events-none absolute -top-[140px] -right-[80px] h-[260px] w-[260px]">
          {[94, 66, 38, 10].map((inset) => (
            <span key={inset} className="absolute rounded-full border-[1.5px] border-white/[0.07]" style={{ inset }} />
          ))}
        </span>
        <div className="relative min-w-0 flex-1">
          <p className="text-[13px] font-medium text-[#ccd1db]">{copy.item.inStock}</p>
          <p className="flex items-end gap-1.5" aria-live="polite">
            <span key={item.amount} className={cn('font-head text-[40px] leading-[60px] font-semibold tabular-nums', bump && 'motion-safe:animate-[popScale_260ms_cubic-bezier(0.34,1.56,0.64,1)]')}>
              {amountText({ ...item, amount: item.amount }).split(' ')[0]}
            </span>
            <span className="pb-2 text-[16px] font-medium text-[#eeff00]">{item.amount === 1 ? item.unit : item.units}</span>
          </p>
          <p className="text-[12px] text-[#ccd1db] italic">{copy.item.alert(amountText({ ...item, amount: item.alertBelow }))}</p>
        </div>
        <div className="relative flex gap-3">
          <button type="button" aria-label={copy.item.less(item.unit)} disabled={item.amount <= 0} onClick={() => step(-1)} className={round}>
            −
          </button>
          <button type="button" aria-label={copy.item.more(item.unit)} onClick={() => step(1)} className={round}>
            +
          </button>
        </div>
      </section>

      <dl className="overflow-hidden rounded-[24px] bg-white text-[14px] shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
        <div className="flex items-center justify-between gap-4 border-b border-[#e2e4e9] px-4 py-[13px]">
          <dt className="text-[#666666]">{copy.item.costPer(item.unit)}</dt>
          <dd className="font-semibold text-[#070b19]">{formatNaira(item.costEach)}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 px-4 py-[13px]">
          <dt className="text-[#666666]">{copy.item.supplier}</dt>
          <dd className="text-right font-semibold text-[#070b19]">{item.supplier ?? copy.item.noSupplier}</dd>
        </div>
      </dl>

      <section className="flex flex-col gap-2.5">
        <h2 className="text-[13px] font-medium text-[#666666]">{copy.item.usedIn}</h2>
        {item.usedIn.length === 0 ? (
          <p className="text-[13px] text-[#666666]">{copy.item.notUsed}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {item.usedIn.map((use, index) => (
              <span key={use.serviceId} className="rounded-full bg-[#f4f5f7] px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#070b19]">
                {copy.item.usedPill(use.service, amountText({ amount: use.perVisit, unit: '', units: '' }).trim(), index === 0)}
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2.5">
        <h2 className="text-[13px] font-medium text-[#666666]">{copy.item.recent}</h2>
        {events.length === 0 ? (
          <p className="text-[13px] text-[#666666]">{copy.item.noHistory}</p>
        ) : (
          <ul className="overflow-hidden rounded-[24px] bg-white shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
            {events.slice(0, 6).map((event, index) => (
              <li key={event.id} className={cn('flex items-center gap-3 px-4 py-3 motion-safe:animate-step', index > 0 && 'border-t border-[#e2e4e9]')} style={{ animationDelay: `${index * 50}ms` }}>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold text-[#070b19]">{event.kind === 'used' ? copy.item.used(event.service ?? '', event.customer) : event.kind === 'restocked' ? copy.item.restocked : copy.item.counted}</p>
                  <p className="mt-0.5 text-[12px] text-[#666666]">
                    {event.kind === 'restocked' ? copy.item.restockedLine(dayOf(event.at), event.cost ? formatNaira(event.cost) : null) : copy.item.usedLine(capital(whenSaid(event.at).split(',')[0]!), event.by)}
                  </p>
                </div>
                <span className={cn('text-[14px] font-semibold tabular-nums', event.change < 0 ? 'text-[#d63030]' : 'text-[#1a8040]')}>
                  {event.change < 0 ? '−' : '+'}
                  {amountText({ amount: Math.abs(event.change), unit: '', units: '' }).trim()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {layout === 'page' ? (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e2e4e9] bg-white px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-[560px] items-center gap-3">{footer}</div>
        </div>
      ) : (
        <div className="mt-4 flex items-center gap-3">{footer}</div>
      )}

      {restocking && (
        <RestockSheet
          item={item}
          onClose={() => setRestocking(false)}
          onDone={(saved) => {
            setRestocking(false);
            onChange(saved);
            void load();
          }}
        />
      )}
    </div>
  );
}

// M-07.3
function RestockSheet({ item, onClose, onDone }: { item: StockItem; onClose: () => void; onDone: (item: StockItem) => void }) {
  const toast = useToast();
  const [count, setCount] = useState('20');
  const [cost, setCost] = useState(String(item.costEach));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const howMany = parseAmount(count) ?? 0;
  const each = parseAmount(cost) ?? 0;
  const amount = (value: number) => amountText({ amount: value, unit: item.unit, units: item.units });

  async function add() {
    if (!(howMany > 0)) {
      setError(copy.restock.needCount);
      return;
    }
    setSaving(true);
    try {
      const saved = await stockApi.restock(item.id, { count: howMany, costEach: each });
      toast({ tone: 'success', title: copy.restock.done(amount(howMany), item.name) });
      onDone(saved);
    } catch (failure) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(failure) });
      setSaving(false);
    }
  }

  const box = 'flex h-[52px] items-center gap-2 rounded-[16px] border bg-white px-4 transition-colors focus-within:border-[1.5px] focus-within:border-[#070b19]';
  return (
    <BookingSheet title={copy.restock.title(item.name)} onClose={onClose}>
      <form
        className="font-body flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <p className="font-head text-[22px] leading-[33px] font-semibold text-[#070b19]">{copy.restock.title(item.name)}</p>
        <div className="grid grid-cols-2 gap-2.5">
          <label className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-[#666666]">{copy.restock.howMany}</span>
            <span className={cn(box, error ? 'border-[1.5px] border-[#bf2626]' : 'border-[#e2e4e9]')}>
              <input value={count} inputMode="decimal" autoFocus onChange={(event) => (setCount(event.target.value.replace(/[^\d.]/g, '')), setError(null))} className="min-w-0 flex-1 bg-transparent text-[15px] font-medium text-[#070b19] outline-none" />
              <span className="text-[14px] font-medium text-[#666666]">{howMany === 1 ? item.unit : item.units}</span>
            </span>
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-[#666666]">{copy.restock.costEach}</span>
            <span className={cn(box, 'border-[#e2e4e9]')}>
              <span className="text-[15px] font-medium text-[#666666]">₦</span>
              <input value={cost} inputMode="numeric" onChange={(event) => setCost(event.target.value.replace(/[^\d,]/g, ''))} className="min-w-0 flex-1 bg-transparent text-[15px] font-medium text-[#070b19] outline-none" />
            </span>
          </label>
        </div>
        {error && <p className="-mt-2 text-[13px] text-[#bf2626]">{error}</p>}
        <div className="flex items-center gap-3 rounded-[18px] bg-[#faffcc] px-4 py-3.5">
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-[#070b19]">{copy.restock.willHave(amount(item.amount + howMany))}</p>
            <p className="mt-0.5 text-[12px] text-[#666666] italic">{copy.restock.expense}</p>
          </div>
          <p className="text-[18px] font-semibold text-[#070b19] tabular-nums">{formatNaira(Math.round(howMany * each))}</p>
        </div>
        <DarkButton type="submit" fullWidth loading={saving}>
          <Icon src={checkCircle} className="h-[18px] w-[18px] invert" />
          {copy.restock.add(amount(howMany || 0))}
        </DarkButton>
      </form>
    </BookingSheet>
  );
}

const UNITS = Object.keys(copy.addItem.units);

/** the list's Add. not drawn in the design: the fields an item needs, in the restock sheet's style */
export function AddItemSheet({ onClose, onAdded }: { onClose: () => void; onAdded: (item: StockItem) => void }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('pack');
  const [amount, setAmount] = useState('');
  const [alert, setAlert] = useState('');
  const [cost, setCost] = useState('');
  const [supplier, setSupplier] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [one, many] = copy.addItem.units[unit]!;

  async function add() {
    if (!name.trim()) {
      setError(copy.addItem.needName);
      return;
    }
    setSaving(true);
    try {
      const item = await stockApi.addItem({ name, category: null, unit: one, units: many, step: unit === 'tub' || unit === 'bottle' ? 0.25 : 1, amount: parseAmount(amount) ?? 0, alertBelow: parseAmount(alert) ?? 0, costEach: parseAmount(cost) ?? 0, supplier: supplier.trim() || null });
      toast({ tone: 'success', title: copy.addItem.done(item.name) });
      onAdded(item);
    } catch (failure) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(failure) });
      setSaving(false);
    }
  }

  return (
    <BookingSheet title={copy.addItem.title} onClose={onClose}>
      <form
        className="font-body flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <p className="font-head text-[22px] leading-[33px] font-semibold text-[#070b19]">{copy.addItem.title}</p>
        <Field label={copy.addItem.name} error={error ?? undefined}>
          {(props) => <input {...props} value={name} maxLength={60} placeholder={copy.addItem.namePlaceholder} onChange={(event) => (setName(event.target.value), setError(null))} />}
        </Field>
        <div className="flex flex-col gap-2.5">
          <p className="text-[13px] font-medium text-[#666666]">{copy.addItem.unit}</p>
          <div role="radiogroup" aria-label={copy.addItem.unit} className="relative flex flex-wrap gap-2">
            <GooeyPill activeKey={unit} fill="bg-[#070b19]" />
            {UNITS.map((key) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={key === unit}
                data-goo-active={key === unit}
                onClick={() => setUnit(key)}
                className={cn('group h-9 rounded-full border px-3.5 text-[13px] transition-colors focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none', key === unit ? 'border-transparent font-semibold text-white' : 'border-[#e2e4e9] bg-white font-medium text-[#666666] hover:border-[#070b19]')}
              >
                <span className={gooeyLabel}>{copy.addItem.units[key]![1]}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Field label={copy.addItem.amount}>{(props) => <input {...props} value={amount} inputMode="decimal" placeholder="0" onChange={(event) => setAmount(event.target.value.replace(/[^\d.]/g, ''))} />}</Field>
          <Field label={copy.addItem.alert}>{(props) => <input {...props} value={alert} inputMode="decimal" placeholder="0" onChange={(event) => setAlert(event.target.value.replace(/[^\d.]/g, ''))} />}</Field>
        </div>
        <Field label={copy.addItem.cost} prefix="₦">
          {(props) => <input {...props} value={cost} inputMode="numeric" placeholder="0" onChange={(event) => setCost(event.target.value.replace(/[^\d,]/g, ''))} />}
        </Field>
        <Field label={copy.addItem.supplier}>{(props) => <input {...props} value={supplier} maxLength={60} onChange={(event) => setSupplier(event.target.value)} />}</Field>
        <DarkButton type="submit" fullWidth loading={saving}>
          <Icon src={addCircle} className="h-[18px] w-[18px] invert" />
          {copy.addItem.save}
        </DarkButton>
      </form>
    </BookingSheet>
  );
}

