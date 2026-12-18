import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { CountUp } from '@/components/effects/CountUp';
import { Button } from '@/components/ui/Button';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { PopMenu } from '@/components/ui/PopMenu';
import { activityCopy } from '@/data/activityCopy';
import { cn } from '@/lib/cn';
import type { ActivityArea, ActivityEntry, ActivityQuery, ActivityWeek } from '@/services/activityTypes';
import { clock } from '../alerts/alertRules';
import { BackButton } from '../commission/PersonRatePage';
import { Avatar } from '../customers/CustomerParts';
import { darkAction, lightAction } from '../services/LifecycleDialogs';
import { formatNaira } from '../services/serviceRules';
import { lineOf, periodChip, subLineOf, whenLong } from './activityRules';
import noResults from '@/assets/illustrations/no-results.svg';
import arrow from '@/assets/icons/solar-arrow-right.svg';
import chat from '@/assets/icons/solar-chat-round-dots.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import close from '@/assets/icons/solar-close-circle.svg';
import dots from '@/assets/icons/solar-menu-dots.svg';
import eye from '@/assets/icons/solar-eye.svg';
import info from '@/assets/icons/solar-info-muted.svg';
import lock from '@/assets/icons/solar-lock-danger.svg';
import restart from '@/assets/icons/solar-restart.svg';

const copy = activityCopy;
const whole = (value: number) => String(Math.round(value));

/** the ring pattern on the dark cards */
export function Rings({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 200 200" className={cn('pointer-events-none absolute', className)} fill="none" stroke="white" strokeOpacity="0.07">
      {[30, 55, 80, 105].map((r) => (
        <circle key={r} cx="100" cy="100" r={r} />
      ))}
    </svg>
  );
}

// M-46.1: the week at a glance, the refused count and (desktop) who was active
export function WeekCards({ week, onRefused }: { week: ActivityWeek; onRefused: () => void }) {
  const total = week.days.reduce((sum, day) => sum + day, 0);
  const top = Math.max(1, ...week.days);
  const today = (new Date().getDay() + 6) % 7;
  return (
    <div className="font-body grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,0.8fr)_minmax(0,0.8fr)] lg:gap-4">
      <div className="relative overflow-hidden rounded-[24px] bg-[#070b19] p-4 text-white lg:flex lg:items-end lg:gap-8 lg:p-5">
        <Rings className="-top-20 -left-16 h-[220px] w-[220px] lg:-top-24 lg:-left-10" />
        <div className="relative flex items-start justify-between lg:block lg:shrink-0">
          <p className="text-[13px] text-white/70">{copy.week.title}</p>
          <p className="font-head text-[24px] font-semibold leading-8 lg:mt-1 lg:text-[32px] lg:leading-10">
            <CountUp value={total} format={whole} />
          </p>
          <p className="hidden text-[12px] text-white/70 lg:block">{copy.week.across}</p>
        </div>
        <div role="img" aria-label={copy.week.chart(total)} className="relative mt-3 flex flex-1 items-end gap-1.5 lg:mt-0 lg:gap-3">
          {week.days.map((count, index) => (
            <div key={copy.week.days[index]} className="flex flex-1 flex-col items-center gap-1.5">
              <div className="flex h-[52px] w-full items-end lg:h-[56px]">
                <span
                  className={cn('w-full origin-bottom rounded-[4px] motion-safe:animate-[bar-rise_0.6s_cubic-bezier(0.32,1.2,0.5,1)_both]', index === today ? 'bg-[#eeff00]' : 'bg-white/15')}
                  style={{ height: `${Math.max(10, (count / top) * 100)}%`, animationDelay: `${index * 40}ms` }}
                />
              </div>
              <span className="text-[10px] text-white/70 lg:text-[11px]">
                <span className="lg:hidden">{copy.week.days[index]?.charAt(0)}</span>
                <span className="max-lg:hidden">{copy.week.days[index]}</span>
              </span>
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={onRefused}
        aria-label={copy.week.seeRefused}
        className="flex flex-col items-start rounded-[24px] bg-[#fff0f0] p-4 text-left transition hover:ring-[1.5px] hover:ring-[#bf2626]/30 active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#bf2626] lg:p-5"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-white">
          <img src={lock} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
        </span>
        <span className="font-head mt-3 text-[24px] font-semibold leading-8 text-[#bf2626]">
          <CountUp value={week.refused} format={whole} />
        </span>
        <span className="text-[12px] leading-4 text-[#bf2626]">
          <span className="lg:hidden">{copy.week.refusedPhone}</span>
          <span className="max-lg:hidden">{copy.week.refused(week.refused)}</span>
        </span>
      </button>

      <div className="relative hidden flex-col items-start overflow-hidden rounded-[24px] bg-[#f6ff99] p-5 lg:flex">
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(#070b19_1px,transparent_1px)] [background-size:12px_12px] opacity-[0.08]" />
        <span className="relative flex h-9 w-9 items-center justify-center rounded-[11px] bg-white">
          <img src={checkCircle} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
        </span>
        <span className="font-head relative mt-3 text-[24px] font-semibold leading-8 text-[#070b19]">
          <CountUp value={week.active} format={whole} />
        </span>
        <span className="relative text-[12px] leading-4 text-[#070b19]">{copy.week.active(week.active)}</span>
      </div>
    </div>
  );
}

const AREAS: readonly (ActivityArea | null)[] = [null, 'bookings', 'team', 'money', 'settings'];

/** All, Bookings, Team, Money (and Settings on desktop) */
export function AreaTabs({ value, onChange, className }: { value: ActivityArea | null; onChange: (area: ActivityArea | null) => void; className?: string }) {
  return (
    <div role="group" aria-label={copy.tabsLabel} className={cn('relative flex flex-wrap gap-2', className)}>
      <GooeyPill activeKey={value ?? 'all'} fill="bg-[#070b19]" />
      {AREAS.map((area) => {
        const on = area === value;
        return (
          <button
            key={area ?? 'all'}
            type="button"
            aria-pressed={on}
            data-goo-active={on}
            onClick={() => onChange(area)}
            className={cn(
              'group h-9 rounded-full border px-4 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 lg:h-8 lg:px-3.5 lg:text-[12px]',
              on ? 'border-transparent font-semibold text-white' : 'border-[#e2e4e9] bg-white font-medium text-[#666666] hover:border-[#070b19]',
              area === 'settings' && 'max-lg:hidden',
            )}
          >
            <span className={gooeyLabel}>{copy.tabs[area ?? 'all']}</span>
          </button>
        );
      })}
    </div>
  );
}

/** M-46.3: the filters in use, each one removable */
export function FilterChips({ query, onChange, className }: { query: ActivityQuery; onChange: (query: ActivityQuery) => void; className?: string }) {
  const period = periodChip(query);
  const chips: { key: string; label: string; clear: Partial<ActivityQuery> }[] = [
    ...(query.who ? [{ key: 'who', label: query.who, clear: { who: null } }] : []),
    ...(query.area ? [{ key: 'area', label: copy.tabs[query.area], clear: { area: null } }] : []),
    ...(query.refusedOnly ? [{ key: 'refused', label: copy.sheet.refusedOnly, clear: { refusedOnly: false } }] : []),
    ...(period ? [{ key: 'period', label: period, clear: { period: null, from: null, to: null } }] : []),
  ];
  return (
    <ul className={cn('flex flex-wrap gap-2', className)}>
      {chips.map((chip) => (
        <li key={chip.key} className="motion-safe:animate-dialog-pop">
          <button
            type="button"
            aria-label={copy.chipRemove(chip.label)}
            onClick={() => onChange({ ...query, ...chip.clear })}
            className="font-body flex h-8 items-center gap-1.5 rounded-full bg-[#f6ff99] pr-2 pl-3.5 text-[13px] font-semibold text-[#070b19] transition hover:bg-[#eeff00] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] lg:h-7 lg:text-[12px]"
          >
            {chip.label}
            <img src={close} alt="" aria-hidden="true" className="h-4 w-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** M-46.3: what the filtered list adds up to */
export function SummaryCard({ query, total, amount }: { query: ActivityQuery; total: number; amount: number }) {
  const money = query.area === 'money' && !query.refusedOnly;
  return (
    <div className="font-body relative flex items-center gap-3.5 overflow-hidden rounded-[24px] bg-[#070b19] p-4 text-white lg:p-5">
      <Rings className="-top-16 -right-10 h-[200px] w-[200px]" />
      {query.who && <Avatar name={query.who} className="relative h-11 w-11 bg-[#eeff00] text-[16px]" />}
      <div className="relative min-w-0">
        <p className="font-head text-[18px] font-semibold leading-6">{money ? copy.summary.paid(formatNaira(amount)) : copy.summary.actions(total)}</p>
        <p className="mt-0.5 text-[13px] text-white/70">{copy.summary.by(total, query.area ? copy.tabs[query.area] : null, query.who)}</p>
      </div>
    </div>
  );
}

function EntryIcon({ entry, className }: { entry: ActivityEntry; className?: string }) {
  if (entry.kind === 'refused') {
    return (
      <span aria-hidden="true" className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-[#fff0f0]', className)}>
        <img src={lock} alt="" className="h-[18px] w-[18px]" />
      </span>
    );
  }
  return <Avatar name={entry.actorName} className={cn('h-10 w-10 text-[14px]', className)} />;
}

export type EntryAction = 'open' | 'message';

export function messageUrl(entry: ActivityEntry): string | null {
  return entry.actorPhone ? `https://wa.me/${entry.actorPhone.replace(/^\+/, '')}` : null;
}

/** one line of the log: the row opens it, ⋯ (phones) opens its menu */
export function ActivityRow({ entry, viewer, nameless, selected = false, menu = true, onOpen }: { entry: ActivityEntry; viewer: string; nameless: boolean; selected?: boolean; menu?: boolean; onOpen: (entry: ActivityEntry) => void }) {
  const [open, setOpen] = useState(false);
  const line = lineOf(entry, { viewer, nameless });
  const closeMenu = useCallback(() => setOpen(false), []);
  const message = entry.actorName !== viewer ? messageUrl(entry) : null;
  const items = [{ key: 'open' as const, icon: eye, label: copy.seeDetail }, ...(message ? [{ key: 'message' as const, icon: chat, label: copy.detail.message(entry.actorName) }] : [])];

  return (
    <li className={cn('relative flex items-center rounded-[18px] transition-colors', selected ? 'bg-[#f4f6fa]' : 'hover:bg-[#f9fafb]')}>
      <button
        type="button"
        aria-current={selected || undefined}
        onClick={() => onOpen(entry)}
        className="font-body flex min-w-0 flex-1 items-center gap-3.5 rounded-[18px] py-3 pr-2 pl-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-inset"
      >
        <EntryIcon entry={entry} />
        <span className="min-w-0 flex-1">
          <span className={cn('block text-[15px] font-semibold leading-[19px] lg:truncate lg:text-[14px]', entry.kind === 'refused' ? 'text-[#bf2626]' : 'text-[#070b19]')}>{line}</span>
          <span className={cn('mt-1 block truncate text-[13px] leading-4 lg:mt-0.5 lg:text-[12px]', entry.kind === 'refused' ? 'text-[#bf2626]' : 'text-[#666666]')}>{subLineOf(entry)}</span>
        </span>
      </button>
      {menu && (
        <div className="relative mr-1.5 shrink-0">
          <button
            type="button"
            aria-label={copy.options(line)}
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={() => setOpen((was) => !was)}
            className="flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-[#eef0f3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]"
          >
            <img src={dots} alt="" aria-hidden="true" className="h-5 w-5" />
          </button>
          {open && (
            <PopMenu
              label={copy.options(line)}
              items={items}
              onClose={closeMenu}
              onPick={(key) => {
                setOpen(false);
                if (key === 'open') onOpen(entry);
                else if (message) window.open(message, '_blank', 'noopener');
              }}
            />
          )}
        </div>
      )}
    </li>
  );
}

export function NothingMatches({ line, onClear, className }: { line: string; onClear?: () => void; className?: string }) {
  return (
    <div className={cn('font-body flex flex-col items-center px-6 py-12 text-center lg:rounded-[28px] lg:bg-white lg:py-20', className)}>
      <img src={noResults} alt="" aria-hidden="true" className="h-[140px] w-auto motion-safe:animate-dialog-pop" />
      <h2 className="font-head mt-7 text-[22px] font-semibold leading-8 text-[#070b19]">{copy.empty.title}</h2>
      <p className="mt-2 text-[14px] leading-[18px] text-[#666666]">{line}</p>
      {onClear && (
        <Button variant="outline" onClick={onClear} className={cn(lightAction, 'mt-5 h-11 gap-2 px-5 lg:h-10 lg:text-[13px]')}>
          <img src={restart} alt="" aria-hidden="true" className="h-4 w-4" />
          {copy.empty.clear}
        </Button>
      )}
    </div>
  );
}

// M-46.4 and 46.5: one line in full. `panel`: beside the list on desktop
export function ActivityDetail({ entry, viewer, panel = false, onBack, onReview }: { entry: ActivityEntry; viewer: string; panel?: boolean; onBack?: () => void; onReview?: () => void }) {
  const navigate = useNavigate();
  const d = copy.detail;
  const [menu, setMenu] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  const mine = entry.actorName === viewer;
  const line = lineOf(entry, { viewer });
  const message = !mine ? messageUrl(entry) : null;
  const refused = entry.kind === 'refused';
  const title = entry.headline ?? line;
  const subtitle = refused ? (entry.reasonLong ?? copy.refusedLine(entry.reason ?? copy.notTheirs)) : entry.subject ? d.by(entry.subject, mine ? d.byYou : entry.actorName, clock(entry.at)) : copy.line(entry.label ?? copy.tabs[entry.area ?? 'bookings'], whenLong(entry.at));
  const facts = [
    ...(entry.facts ?? []),
    ...(!refused ? [{ label: d.who, value: mine ? copy.youTag(entry.actorName) : entry.actorName }] : []),
    { label: d.when, value: whenLong(entry.at) },
    ...(entry.device ? [{ label: d.from, value: entry.device }] : []),
    ...(entry.booking && !entry.facts ? [{ label: d.booking, value: `${entry.booking.service}, ${whenLong(entry.booking.startsAt)}` }] : []),
    ...(entry.note ? [{ label: d.note, value: `“${entry.note}”` }] : []),
  ];

  const options = message && (
    <div className="relative shrink-0">
      <button type="button" aria-label={copy.options(line)} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((was) => !was)} className="flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-[#eef0f3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
        <img src={dots} alt="" aria-hidden="true" className="h-5 w-5" />
      </button>
      {menu && (
        <PopMenu
          label={copy.options(line)}
          items={[{ key: 'message', icon: chat, label: d.message(entry.actorName) }]}
          onClose={closeMenu}
          onPick={() => {
            setMenu(false);
            window.open(message, '_blank', 'noopener');
          }}
        />
      )}
    </div>
  );

  return (
    <section aria-label={title} className={cn('font-body flex flex-col gap-5', panel && 'rounded-[28px] bg-white p-6')}>
      {onBack && (
        <div className="flex items-center justify-between">
          <BackButton label={copy.backToList} onClick={onBack} />
          {options}
        </div>
      )}
      <div className={cn('flex items-start gap-4', !panel && 'flex-col gap-3')}>
        {panel ? (
          refused ? <EntryIcon entry={entry} className="h-12 w-12" /> : <Avatar name={entry.actorName} className="h-12 w-12 bg-[#eeff00] text-[18px]" />
        ) : (
          refused && <EntryIcon entry={entry} className="h-14 w-14 rounded-[16px] [&>img]:h-6 [&>img]:w-6" />
        )}
        <div className="flex w-full min-w-0 flex-1 items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className={cn('font-head font-semibold text-[#070b19]', panel ? 'text-[22px] leading-8' : 'text-[26px] leading-[34px]')}>{title}</h1>
            <p className={cn('mt-1 text-[14px] leading-[18px] lg:text-[13px]', refused ? 'text-[#bf2626]' : 'text-[#666666]')}>{subtitle}</p>
          </div>
          {panel && options}
        </div>
      </div>

      {entry.before && entry.after && (
        <div className="flex items-center gap-3">
          <div className="flex-1 rounded-[20px] border-[1.5px] border-[#e2e4e9] p-4">
            <p className="text-[12px] text-[#666666]">{d.before}</p>
            <p className="font-head mt-1 text-[22px] font-semibold text-[#9aa0ab]">{entry.before}</p>
          </div>
          <img src={arrow} alt="" aria-hidden="true" className="h-5 w-5 shrink-0 opacity-50" />
          <div className="relative flex-1 overflow-hidden rounded-[20px] bg-[#070b19] p-4 text-white">
            <Rings className="-top-12 -right-12 h-[150px] w-[150px]" />
            <p className="relative text-[12px] text-white/70">{d.after}</p>
            <p className="font-head relative mt-1 text-[22px] font-semibold">{entry.after}</p>
          </div>
        </div>
      )}

      <dl className="rounded-[20px] border-[1.5px] border-[#e2e4e9] px-4">
        {facts.map((fact) => (
          <div key={fact.label} className="flex items-center justify-between gap-4 border-b border-[#eef0f3] py-3.5 text-[14px] last:border-b-0 lg:text-[13px]">
            <dt className="shrink-0 text-[#666666]">{fact.label}</dt>
            <dd className="text-right font-semibold break-words text-[#070b19]">{fact.value}</dd>
          </div>
        ))}
      </dl>

      {entry.outcome && (
        <p className="flex gap-2 text-[13px] leading-4 text-[#666666] lg:text-[12px]">
          <img src={info} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
          {entry.outcome}
        </p>
      )}

      {(refused || entry.kind === 'request') && (message || entry.fix || onReview) && (
        <div className={cn('flex gap-3', !panel && 'flex-col')}>
          {entry.kind === 'request' && onReview && (
            <Button variant="outline" fullWidth onClick={onReview} className={darkAction}>
              {d.review}
            </Button>
          )}
          {refused && message && (
            <Button variant="outline" fullWidth onClick={() => window.open(message, '_blank', 'noopener')} className={cn(darkAction, 'gap-2.5')}>
              {d.message(entry.actorName)}
              <img src={chat} alt="" aria-hidden="true" className="h-5 w-5 invert" />
            </Button>
          )}
          {refused && entry.fix && (
            <Button variant="outline" fullWidth onClick={() => entry.fix && navigate(entry.fix.to)} className={lightAction}>
              {entry.fix.label}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
