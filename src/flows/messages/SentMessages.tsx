import { useEffect, useState, type ReactNode } from 'react';
import { BackLink } from '@/components/app/BackLink';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { messageCopy as copy } from '@/data/messageCopy';
import { cn } from '@/lib/cn';
import { customerApi } from '@/services/customerApi';
import { messageApi, type CustomerPrefs, type MessageKind, type SentMessage } from '@/services/messageApi';
import type { OwnerVisit } from '@/services/visitTypes';
import { Icon } from '../customerBooking/BookingParts';
import { firstName } from '../customers/customerRules';
import { LoadFailed } from '../customers/LoadFailed';
import { clockOf, dayOf, dayTimeOf } from '../visit/visitRules';
import calendar from '@/assets/icons/solar-calendar.svg';
import chat from '@/assets/icons/solar-chat-round-dots.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import clock from '@/assets/icons/solar-clock-circle.svg';
import danger from '@/assets/icons/solar-danger.svg';
import restart from '@/assets/icons/solar-restart.svg';
import shield from '@/assets/icons/solar-shield-check.svg';

const ICONS: Record<MessageKind, string> = { confirmed: checkCircle, 'day-before': calendar, 'two-hours': clock, changed: restart, 'thank-you': chat, 'miss-you': chat };

interface Loaded {
  name?: string;
  visit: { startsAt: string; service: string; staffName: string } | null;
  sent: SentMessage[];
  prefs: CustomerPrefs | null;
}

/** loads again when the key changes */
function useLoaded(key: string, fetch: () => Promise<Loaded>) {
  const [state, setState] = useState<{ status: 'loading' } | { status: 'failed' } | ({ status: 'ready' } & Loaded)>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const timing = useSkeletonTiming(state.status === 'loading');
  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    fetch().then(
      (loaded) => !cancelled && setState({ status: 'ready', ...loaded }),
      () => !cancelled && setState({ status: 'failed' }),
    );
    return () => {
      cancelled = true;
    };
    // fetch changes every render; the key says when it means something new
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);
  return { state, retry: () => setAttempt((n) => n + 1), ...timing };
}

const prefsOf = (customerId: string | null) => (customerId ? messageApi.getCustomerPrefs(customerId).catch(() => null) : Promise.resolve(null));

// M-40.3: what went out about one visit, from the visit page
export function SentMessages({ visit, layout, onBack }: { visit: OwnerVisit; layout: 'page' | 'drawer'; onBack: () => void }) {
  const name = firstName(visit.customer.name);
  const load = useLoaded(`${visit.id}|${visit.customer.id}`, async () => {
    const [sent, prefs] = await Promise.all([messageApi.listSent(visit.id), prefsOf(visit.customer.id)]);
    return { visit, sent, prefs };
  });
  return (
    <div className={cn('font-body flex flex-col gap-5', layout === 'page' ? 'animate-step pb-32' : 'min-h-full px-7 pt-7 pb-6')}>
      <BackLink label={copy.sent.back(name)} onClick={onBack} />
      <SentLog name={name} load={load} line={copy.sent.line(dayOf(visit.startsAt), visit.service, visit.staffName)} />
    </div>
  );
}

// X-05.2 desktop's right side: their latest visit that had messages
export function CustomerMessages({ customerId }: { customerId: string }) {
  const load = useLoaded(customerId, async () => {
    const [customer, latest, prefs] = await Promise.all([customerApi.getCustomer(customerId), messageApi.listSentToCustomer(customerId), prefsOf(customerId)]);
    return { name: firstName(customer.name), visit: latest?.visit ?? null, sent: latest?.sent ?? [], prefs };
  });
  if (load.state.status === 'loading') return load.showSkeleton ? <ListRowsSkeleton rows={4} withPill={false} /> : null;
  const visit = load.state.status === 'ready' ? load.state.visit : null;
  const name = load.state.status === 'ready' ? (load.state.name ?? '') : '';
  return <SentLog name={name} load={load} empty={copy.sent.noneToCustomer(name)} line={visit ? copy.sent.line(dayOf(visit.startsAt), visit.service, visit.staffName) : null} />;
}

function SentLog({ name, load, line, empty = copy.sent.none }: { name: string; load: ReturnType<typeof useLoaded>; line: string | null; empty?: string }) {
  const { state } = load;
  let body: ReactNode;
  if (state.status === 'failed') body = <LoadFailed message={copy.sent.loadFailed} retryLabel={copy.retry} onRetry={load.retry} />;
  else if (state.status === 'loading') body = load.showSkeleton && <ListRowsSkeleton rows={3} withPill={false} />;
  else if (state.sent.length === 0) body = <p className="text-[14px] text-[#666666]">{empty}</p>;
  else {
    body = (
      <>
        <ol className="flex flex-col gap-4 rounded-[24px] bg-white p-4 shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
          {state.sent.map((item, index) => (
            <li key={item.id} className="flex gap-3 motion-safe:animate-step" style={{ animationDelay: `${index * 70}ms` }}>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f4f5f7]">
                <Icon src={ICONS[item.kind]} className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="pt-[3px] text-[14px] font-semibold text-[#070b19]">{copy.kinds[item.kind].title}</p>
                  <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-[12px] leading-[15px] font-semibold', item.status === 'read' ? 'bg-[#eeff00] text-[#070b19]' : item.status === 'failed' ? 'bg-[#fceded] text-[#d63030]' : 'bg-[#f4f5f7] text-[#070b19]')}>
                    {copy.sent.status[item.status]}
                  </span>
                </div>
                <p className="mt-[3px] text-[13px] text-[#666666]">{copy.sent.meta(dayTimeOf(item.sentAt), item.channel)}</p>
              </div>
            </li>
          ))}
        </ol>
        {state.sent
          .filter((item) => item.fellBackAt)
          .map((item) => (
            <section key={item.id} className="flex flex-col gap-3 rounded-[20px] bg-[#fceded] px-4 py-3.5">
              <p className="flex gap-2.5 text-[14px] font-semibold text-[#d63030]">
                <Icon src={danger} className="mt-px h-[18px] w-[18px]" />
                {copy.sent.fellBack(copy.sent.shortKind[item.kind], name)}
              </p>
              <p className="text-[13px] text-[#666666] italic">{copy.sent.fellBackLine(clockOf(item.fellBackAt!))}</p>
            </section>
          ))}
        {state.prefs && (
          <p className="flex gap-2.5 text-[13px] leading-[18px] text-[#666666] italic">
            <Icon src={shield} className="mt-px h-4 w-4 opacity-70" />
            <span>{copy.prefs.summary(name, state.prefs.channel, state.prefs.reminders, state.prefs.offers)}</span>
          </p>
        )}
      </>
    );
  }
  return (
    <>
      <div>
        <h1 tabIndex={-1} className="font-head text-[26px] leading-[34px] font-semibold text-[#070b19] outline-none">
          {copy.sent.title(name)}
        </h1>
        {line && <p className="mt-1.5 text-[14px] leading-5 text-[#666666]">{line}</p>}
      </div>
      {body}
    </>
  );
}
