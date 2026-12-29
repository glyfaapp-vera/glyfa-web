import { useEffect, useState, type ReactNode } from 'react';
import { AdaptiveStepper } from '@/components/ui/AdaptiveStepper';
import { Button } from '@/components/ui/Button';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { Switch } from '@/components/ui/Switch';
import { useToast } from '@/components/ui/Toast';
import { jobCopy as copy } from '@/data/jobCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { jobApi, type Job, type PaidBy, type StockUse } from '@/services/jobApi';
import { serviceApi } from '@/services/serviceApi';
import type { OwnerVisit } from '@/services/visitTypes';
import { BookingSheet, DarkButton, Field, Icon } from '../customerBooking/BookingParts';
import { firstName } from '../customers/customerRules';
import { formatNaira } from '../services/serviceRules';
import { amountText, clockText, parseNaira, progressOf, secondsSince, timeLeftLine, totalOf } from './jobRules';
import { clockOf } from './visitRules';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import closeCircle from '@/assets/icons/solar-close-circle.svg';
import addCircle from '@/assets/icons/solar-add-circle.svg';

/** the four steps across the top: done ones black, the one in hand yellow, the rest grey. 5 = all done */
export function StepTrack({ current }: { current: 1 | 2 | 3 | 4 | 5 }) {
  return (
    <ol aria-label={copy.stepsLabel} className="font-body grid grid-cols-[auto_1fr_auto_1fr_auto_1fr_auto] items-start">
      {copy.steps.map((label, index) => {
        const number = index + 1;
        const state = number < current ? 'done' : number === current ? 'now' : 'todo';
        return (
          <li key={label} aria-current={state === 'now' ? 'step' : undefined} className="contents">
            {index > 0 && (
              <span aria-hidden="true" className="relative mx-1.5 mt-3 h-[2px] overflow-hidden rounded-full bg-[#e2e4e9]">
                <span className={cn('absolute inset-0 origin-left bg-[#070b19] transition-transform duration-500 ease-out motion-reduce:transition-none', number <= current ? 'scale-x-100' : 'scale-x-0')} />
              </span>
            )}
            <span className="flex min-w-10 flex-col items-center gap-1">
              <span
                className={cn(
                  'relative flex h-[26px] w-[26px] items-center justify-center rounded-full text-[11px] font-semibold transition-colors duration-300',
                  state === 'done' && 'bg-[#070b19]',
                  state === 'now' && 'bg-[#eeff00] text-[#070b19]',
                  state === 'todo' && 'bg-[#f4f5f7] text-[#a6abb2]',
                )}
              >
                {state === 'now' && <span aria-hidden="true" className="absolute inset-0 rounded-full bg-[#eeff00] motion-safe:animate-ping motion-safe:[animation-duration:2s]" />}
                {state === 'done' ? <img src={checkCircle} alt="" className="h-3.5 w-3.5 invert" /> : <span className="relative">{number}</span>}
              </span>
              <span className={cn('text-[11px] whitespace-nowrap', state === 'now' ? 'font-semibold text-[#070b19]' : state === 'done' ? 'font-medium text-[#070b19]' : 'text-[#a6abb2]')}>{label}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** ticks every second while shown */
function useNow(running: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [running]);
  return now;
}

/** M-20.2: the dark card with the running time and how much of the service's time is used */
export function TimerCard({ job, minutes }: { job: Job; minutes: number }) {
  const now = useNow(!job.finishedAt);
  const seconds = secondsSince(job.startedAt, now);
  const progress = progressOf(seconds, minutes);
  const over = seconds > minutes * 60;
  return (
    <section aria-label={copy.timerLabel} className="relative flex flex-col gap-3 overflow-hidden rounded-[24px] bg-[#070b19] p-5 text-white">
      <span aria-hidden="true" className="pointer-events-none absolute -top-[140px] -right-[100px] h-[260px] w-[260px]">
        {[94, 66, 38, 10].map((inset) => (
          <span key={inset} className="absolute rounded-full border-[1.5px] border-white/[0.07]" style={{ inset }} />
        ))}
      </span>
      <p className="relative text-[13px] font-medium text-[#ccd1db]">{copy.startedAt(clockOf(job.startedAt))}</p>
      <p className="font-head relative text-[44px] leading-[66px] font-semibold tabular-nums">{clockText(seconds)}</p>
      <div className="relative h-2 overflow-hidden rounded-[4px] bg-[#4d5261]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label={timeLeftLine(seconds, minutes)}>
        <span className={cn('absolute inset-y-0 left-0 rounded-[4px] transition-[width] duration-1000 ease-linear motion-reduce:transition-none', over ? 'bg-[#f97066]' : 'bg-[#eeff00]')} style={{ width: `${progress * 100}%` }} />
      </div>
      <p className="relative text-[12px] text-[#ccd1db] italic">{timeLeftLine(seconds, minutes)}</p>
    </section>
  );
}

const card = 'overflow-hidden rounded-[24px] bg-white shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none';

/** M-20.2: what comes out of stock, with Edit turning the amounts into steppers */
export function StockCard({ visit, job, onChange }: { visit: OwnerVisit; job: Job; onChange: (job: Job) => void }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<StockUse[]>(job.stock);
  const [saving, setSaving] = useState(false);
  const rows = editing ? draft : job.stock;

  async function done() {
    const changed = JSON.stringify(draft) !== JSON.stringify(job.stock);
    if (!changed) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      onChange(await jobApi.setStock(visit.id, draft));
      setEditing(false);
      toast({ tone: 'success', title: copy.stock.saved });
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
    }
    setSaving(false);
  }

  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between text-[13px]">
        <h2 className="font-medium text-[#666666]">{copy.stock.title}</h2>
        {job.stock.length > 0 && (
          <Button variant="outline" loading={saving} className="h-7 rounded-[8px] border-0 bg-transparent px-1.5 text-[13px] font-semibold text-[#070b19] lg:h-7 lg:text-[13px]" onClick={() => (editing ? void done() : (setDraft(job.stock), setEditing(true)))}>
            {editing ? copy.stock.done : copy.stock.edit}
          </Button>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="text-[13px] text-[#666666]">{copy.stock.none}</p>
      ) : (
        <ul className={card}>
          {rows.map((item) => (
            <li key={item.id} className="flex min-h-[41px] items-center justify-between gap-3 border-b border-[#e2e4e9] px-4 py-3 text-[14px] last:border-b-0">
              <span className="font-medium text-[#070b19]">{item.name}</span>
              {editing ? (
                <AdaptiveStepper
                  label={copy.stock.amount(item.name)}
                  value={item.amount}
                  step={item.step}
                  min={0}
                  max={item.step < 1 ? 10 : 50}
                  valueWidth={84}
                  format={(amount) => (amount === 0 ? '0' : amountText({ ...item, amount }))}
                  onChange={(amount) => setDraft((list) => list.map((row) => (row.id === item.id ? { ...row, amount } : row)))}
                />
              ) : (
                <span className="font-semibold text-[#070b19]">{amountText(item)}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** extras added during the job, each with a remove button */
export function ExtrasList({ visit, job, onChange }: { visit: OwnerVisit; job: Job; onChange: (job: Job) => void }) {
  const toast = useToast();
  const [removing, setRemoving] = useState<string | null>(null);
  if (!job.extras.length) return null;
  async function remove(id: string) {
    setRemoving(id);
    try {
      onChange(await jobApi.removeExtra(visit.id, id));
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
    }
    setRemoving(null);
  }
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="text-[13px] font-medium text-[#666666]">{copy.extras.title}</h2>
      <ul className={card}>
        {job.extras.map((extra) => (
          <li key={extra.id} className="flex items-center gap-3 border-b border-[#e2e4e9] py-2 pr-2 pl-4 text-[14px] last:border-b-0 motion-safe:animate-step">
            <span className="min-w-0 flex-1 truncate text-[#070b19]">{extra.name}</span>
            <span className="font-semibold text-[#070b19]">{formatNaira(extra.price)}</span>
            <Button variant="outline" aria-label={copy.extras.remove(extra.name)} title={copy.extras.remove(extra.name)} loading={removing === extra.id} className="h-8 w-8 rounded-full border-0 bg-transparent px-0 lg:h-8" onClick={() => void remove(extra.id)}>
              <Icon src={closeCircle} className="h-4 w-4 opacity-60" />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AddExtraButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="outline" className="h-[46px] w-full justify-start rounded-[18px] border border-[#e2e4e9] px-4 text-[14px] lg:h-[46px] lg:text-[14px]" onClick={onClick}>
      <Icon src={addCircle} />
      {copy.extras.add}
    </Button>
  );
}

/** a picked service fills both fields; anything else can be typed */
export function ExtraSheet({ visit, onAdded, onClose }: { visit: OwnerVisit; onAdded: (job: Job) => void; onClose: () => void }) {
  const toast = useToast();
  const [services, setServices] = useState<{ name: string; price: number }[]>([]);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [errors, setErrors] = useState<{ name?: string; price?: string }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    serviceApi
      .listServices()
      .then((list) => !cancelled && setServices(list.filter((item) => !item.pause && item.name !== visit.service).map((item) => ({ name: item.name, price: item.price }))))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [visit.service]);

  async function add() {
    const amount = parseNaira(price);
    const next = { name: name.trim() ? undefined : copy.extras.needName, price: amount === null ? copy.extras.needPrice : undefined };
    setErrors(next);
    if (next.name || next.price || amount === null) return;
    setSaving(true);
    try {
      onAdded(await jobApi.addExtra(visit.id, { name: name.trim(), price: amount }));
      toast({ tone: 'success', title: copy.extras.added(name.trim()) });
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
      setSaving(false);
    }
  }

  return (
    <BookingSheet title={copy.extras.sheetTitle} onClose={onClose}>
      <form
        className="font-body flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <p className="font-head text-[22px] leading-[30px] font-semibold text-[#070b19]">{copy.extras.sheetTitle}</p>
        {services.length > 0 && (
          <div className="flex flex-col gap-2.5">
            <p className="text-[13px] font-medium text-[#666666]">{copy.extras.services}</p>
            <div className="relative flex flex-wrap gap-2">
              <GooeyPill activeKey={services.some((item) => item.name === name) ? name : null} fill="bg-[#070b19]" />
              {services.map((item) => {
                const on = item.name === name;
                return (
                  <button
                    key={item.name}
                    type="button"
                    aria-pressed={on}
                    data-goo-active={on}
                    onClick={() => (setName(item.name), setPrice(String(item.price)), setErrors({}))}
                    className={cn(
                      'group h-9 rounded-full border px-3.5 text-[13px] transition-colors focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none',
                      on ? 'border-transparent font-semibold text-white' : 'border-[#e2e4e9] bg-white font-medium text-[#666666] hover:border-[#070b19]',
                    )}
                  >
                    <span className={gooeyLabel}>
                      {item.name} · {formatNaira(item.price)}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1 text-[13px] font-medium text-[#666666]">{copy.extras.or}</p>
          </div>
        )}
        <Field label={copy.extras.what} error={errors.name}>
          {(props) => <input {...props} value={name} maxLength={60} placeholder={copy.extras.whatPlaceholder} onChange={(event) => setName(event.target.value)} />}
        </Field>
        <Field label={copy.extras.price} prefix="₦" error={errors.price}>
          {(props) => <input {...props} value={price} inputMode="numeric" placeholder={copy.extras.pricePlaceholder} onChange={(event) => setPrice(event.target.value.replace(/[^\d,]/g, ''))} />}
        </Field>
        <DarkButton type="submit" fullWidth loading={saving}>
          <Icon src={addCircle} className="h-[18px] w-[18px] invert" />
          {copy.extras.addButton}
        </DarkButton>
      </form>
    </BookingSheet>
  );
}

const PAID: readonly PaidBy[] = ['transfer', 'cash', 'pos', 'not-yet'];

/** M-05.1 */
export function FinishSheet({ visit, job, onFinished, onClose }: { visit: OwnerVisit; job: Job; onFinished: (job: Job, asked: boolean) => void; onClose: () => void }) {
  const toast = useToast();
  const name = firstName(visit.customer.name);
  const canAsk = Boolean(visit.customer.phone);
  const [paidBy, setPaidBy] = useState<PaidBy>('transfer');
  const [ask, setAsk] = useState(canAsk);
  const [saving, setSaving] = useState(false);

  async function finish() {
    setSaving(true);
    try {
      onFinished(await jobApi.finishJob(visit.id, { paidBy, askToConfirm: ask && canAsk }), ask && canAsk);
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
      setSaving(false);
    }
  }

  return (
    <BookingSheet title={copy.finishSheet.title(name, visit.service)} onClose={onClose}>
      <div className="font-body flex flex-col gap-4">
        <p className="font-head text-[22px] leading-[30px] font-semibold text-[#070b19]">{copy.finishSheet.title(name, visit.service)}</p>
        <dl className="overflow-hidden rounded-[24px] bg-[#f4f5f7] text-[14px]">
          <Line term={visit.service} value={formatNaira(job.price)} />
          {job.extras.map((extra) => (
            <Line key={extra.id} term={copy.finishSheet.extra(extra.name)} value={formatNaira(extra.price)} />
          ))}
          <div className="flex items-center justify-between px-4 py-3">
            <dt className="text-[15px] font-semibold text-[#070b19]">{copy.finishSheet.total}</dt>
            <dd className="text-[18px] font-semibold text-[#070b19]">{formatNaira(totalOf(job))}</dd>
          </div>
        </dl>
        <div className="flex flex-col gap-2.5">
          <p id="paid-by" className="text-[13px] font-medium text-[#666666]">
            {copy.finishSheet.howPaid(name)}
          </p>
          <div role="radiogroup" aria-labelledby="paid-by" className="relative flex flex-wrap gap-2">
            <GooeyPill activeKey={paidBy} fill="bg-[#070b19]" />
            {PAID.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={option === paidBy}
                data-goo-active={option === paidBy}
                onClick={() => setPaidBy(option)}
                className={cn(
                  'group h-[38px] rounded-full border px-3.5 text-[13px] transition-colors focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none',
                  option === paidBy ? 'border-transparent font-semibold text-white' : 'border-[#e2e4e9] bg-white font-medium text-[#666666] hover:border-[#070b19]',
                )}
              >
                <span className={gooeyLabel}>{copy.paidBy[option]}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-[20px] bg-[#faffcc] px-4 py-3.5">
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-[#070b19]">{copy.finishSheet.ask(name)}</p>
            <p className="mt-0.5 text-[13px] text-[#666666]">{canAsk ? copy.finishSheet.askLine : copy.finishSheet.noPhone}</p>
          </div>
          <Switch checked={ask && canAsk} disabled={!canAsk} onChange={setAsk} label={copy.finishSheet.ask(name)} size="xl" whiteKnob />
        </div>
        <DarkButton fullWidth loading={saving} onClick={() => void finish()}>
          <Icon src={checkCircle} className="h-[18px] w-[18px] invert" />
          {ask && canAsk ? copy.finishSheet.finishAndSend : copy.finishSheet.finishOnly}
        </DarkButton>
      </div>
    </BookingSheet>
  );
}

function Line({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-[#e2e4e9] px-4 py-[13px]">
      <dt className="text-[#666666]">{term}</dt>
      <dd className="font-semibold text-[#070b19]">{value}</dd>
    </div>
  );
}

/** the white card of label and value rows (M-05.2, M-05.3) */
export function JobRows({ rows }: { rows: { term: string; value: ReactNode }[] }) {
  return (
    <dl className={cn(card, 'text-[14px]')}>
      {rows.map((row) => (
        <div key={row.term} className="flex items-center justify-between gap-4 border-b border-[#e2e4e9] px-4 py-[13px] last:border-b-0">
          <dt className="text-[#666666]">{row.term}</dt>
          <dd className="text-right font-semibold text-[#070b19]">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
