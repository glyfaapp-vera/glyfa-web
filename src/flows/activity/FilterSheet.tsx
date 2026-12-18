import { useEffect, useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { useDialog } from '@/components/ui/useDialog';
import { activityCopy } from '@/data/activityCopy';
import { dateKey } from '@/lib/availability';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { activityApi, NO_FILTER, type ActivityArea, type ActivityPeriod, type ActivityQuery } from '@/services/activityApi';
import { darkAction, lightAction } from '../services/LifecycleDialogs';
import arrow from '@/assets/icons/solar-arrow-right.svg';
import close from '@/assets/icons/solar-close-circle.svg';

const copy = activityCopy.sheet;
const AREAS: readonly ActivityArea[] = ['bookings', 'team', 'money', 'settings'];
const PERIODS: readonly ActivityPeriod[] = ['today', 'week', 'month', 'dates'];

const chip = (on: boolean) =>
  cn(
    'group h-9 rounded-full border px-4 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 lg:h-8 lg:px-3.5 lg:text-[12px]',
    on ? 'border-transparent font-semibold text-white' : 'border-[#e2e4e9] bg-white font-medium text-[#666666] hover:border-[#070b19]',
  );

// M-46.2: who, what and when. a sheet on phones, a panel from the right on desktop
export function FilterSheet({ query, people, onApply, onClose }: { query: ActivityQuery; people: readonly string[]; onApply: (query: ActivityQuery) => void; onClose: () => void }) {
  const desktop = useIsDesktop();
  const titleId = useId();
  const [draft, setDraft] = useState(query);
  const [count, setCount] = useState<number | null>(null);
  const set = (change: Partial<ActivityQuery>) => setDraft((before) => ({ ...before, ...change }));

  // how many the button will show, once picking pauses
  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(() => {
      activityApi.listActivity({ page: 1, query: draft }).then(
        (page) => current && setCount(page.total),
        () => current && setCount(null),
      );
    }, 250);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [draft]);

  return (
    <dialog
      {...useDialog(true, onClose)}
      aria-labelledby={titleId}
      className={cn(
        'border-0 bg-white p-0 backdrop:bg-[#0a0d1a]/40 motion-safe:backdrop:animate-backdrop-in',
        'mx-0 mt-auto mb-0 max-h-[92dvh] w-full max-w-none rounded-t-[28px] motion-safe:animate-sheet',
        'lg:my-0 lg:mr-0 lg:ml-auto lg:h-dvh lg:max-h-none lg:w-[460px] lg:rounded-t-none lg:rounded-l-[28px] motion-safe:lg:animate-drawer',
      )}
    >
      <form
        className="font-body flex min-h-full flex-col gap-6 px-6 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom))] lg:p-8"
        onSubmit={(event) => {
          event.preventDefault();
          onApply(draft);
        }}
      >
        <span aria-hidden="true" className="h-1 w-10 self-center rounded-full bg-[#e2e4e9] lg:hidden" />
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="font-head text-[22px] font-semibold leading-8 text-[#070b19]">
            {copy.title}
          </h2>
          {desktop ? (
            <button type="button" aria-label={copy.close} onClick={onClose} className="-mr-1 rounded-full p-1 transition hover:bg-[#f4f6fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
              <img src={close} alt="" aria-hidden="true" className="h-6 w-6" />
            </button>
          ) : (
            <button type="button" onClick={() => setDraft(NO_FILTER)} className="rounded text-[14px] font-semibold text-[#00738c] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00738c]">
              {copy.clear}
            </button>
          )}
        </div>

        <fieldset>
          <legend className="mb-3 text-[13px] font-medium text-[#666666]">{copy.who}</legend>
          <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
            {[null, ...people].map((person) => {
              const on = draft.who === person;
              const name = person ?? copy.everyone;
              return (
                <button key={name} type="button" aria-pressed={on} onClick={() => set({ who: person })} className="group flex w-[62px] shrink-0 flex-col items-center gap-1.5 rounded-[14px] py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
                  <span aria-hidden="true" className={cn('font-head flex h-12 w-12 items-center justify-center rounded-full border-[1.5px] text-[17px] font-semibold text-[#070b19] transition-all duration-200', on ? 'scale-105 border-[#070b19] bg-[#eeff00]' : 'border-transparent group-hover:bg-[#f4f6fa]')}>
                    {person ? person.charAt(0).toUpperCase() : copy.everyone}
                  </span>
                  <span className={cn('max-w-full truncate text-[12px]', on ? 'font-semibold text-[#070b19]' : 'text-[#666666]')}>{name}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-3 text-[13px] font-medium text-[#666666]">{copy.what}</legend>
          <div className="relative flex flex-wrap gap-2">
            <GooeyPill activeKey={draft.area} fill="bg-[#070b19]" />
            {AREAS.map((area) => (
              <button key={area} type="button" aria-pressed={draft.area === area} data-goo-active={draft.area === area} onClick={() => set({ area: draft.area === area ? null : area })} className={chip(draft.area === area)}>
                <span className={gooeyLabel}>{activityCopy.tabs[area]}</span>
              </button>
            ))}
            <button type="button" aria-pressed={draft.refusedOnly} onClick={() => set({ refusedOnly: !draft.refusedOnly })} className={cn(chip(draft.refusedOnly), draft.refusedOnly && 'bg-[#070b19]')}>
              {copy.refusedOnly}
            </button>
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-3 text-[13px] font-medium text-[#666666]">{copy.when}</legend>
          <div className="relative flex flex-wrap gap-2">
            <GooeyPill activeKey={draft.period} fill="bg-[#070b19]" />
            {PERIODS.map((period) => (
              <button
                key={period}
                type="button"
                aria-pressed={draft.period === period}
                data-goo-active={draft.period === period}
                onClick={() => set(draft.period === period ? { period: null, from: null, to: null } : { period, ...(period !== 'dates' && { from: null, to: null }) })}
                className={chip(draft.period === period)}
              >
                <span className={gooeyLabel}>{activityCopy.periods[period]}</span>
              </button>
            ))}
          </div>
          {draft.period === 'dates' && (
            <div className="mt-4 grid grid-cols-2 gap-3 motion-safe:animate-dialog-pop">
              {(['from', 'to'] as const).map((edge) => (
                <label key={edge} className="flex flex-col gap-1.5 text-[12px] font-medium text-[#666666]">
                  {copy[edge]}
                  <input
                    type="date"
                    value={draft[edge] ?? ''}
                    max={edge === 'from' ? (draft.to ?? dateKey(new Date())) : dateKey(new Date())}
                    min={edge === 'to' ? (draft.from ?? undefined) : undefined}
                    onChange={(event) => set({ [edge]: event.target.value || null })}
                    className="h-11 rounded-[14px] border-[1.5px] border-[#e2e4e9] px-3 text-[14px] text-[#070b19] focus:border-[#070b19] focus:outline-none"
                  />
                </label>
              ))}
            </div>
          )}
        </fieldset>

        <div className="mt-auto flex gap-3 pt-2">
          {desktop && (
            <Button variant="outline" fullWidth onClick={() => setDraft(NO_FILTER)} className={lightAction}>
              {copy.clear}
            </Button>
          )}
          <Button type="submit" variant="outline" fullWidth className={cn(darkAction, 'gap-2.5')}>
            {copy.show(count)}
            <img src={arrow} alt="" aria-hidden="true" className="h-5 w-5 invert" />
          </Button>
        </div>
      </form>
    </dialog>
  );
}
