import { Fragment, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Pager } from '@/components/ui/Pager';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { listCopy } from '@/data/listCopy';
import { teamActivityCopy as copy } from '@/data/staffBookingCopy';
import { formatDay, formatShortTime } from '@/flows/calendar/calendarRules';
import { RateChips } from '@/flows/commission/RateParts';
import { Avatar } from '@/flows/customers/CustomerParts';
import { LoadFailed } from '@/flows/customers/LoadFailed';
import { Tag, wideHeadingClass } from '@/flows/hours/HoursParts';
import { useServerList } from '@/hooks/usePagedList';
import { dateKey } from '@/lib/availability';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { activityApi, type ActivityEntry, type ActivityFilter } from '@/services/activityApi';
import block from '@/assets/icons/block-danger.svg';
import check from '@/assets/icons/check.svg';
import edit from '@/assets/icons/edit.svg';

// M-33.9. owner only
export function TeamActivityPage() {
  const { business } = useAppData();
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  return <TeamActivity />;
}

const FILTERS: readonly ActivityFilter[] = ['all', 'refused', 'request'];

function TeamActivity() {
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [counts, setCounts] = useState<{ refused: number; requests: number } | null>(null);
  const list = useServerList<ActivityEntry>(({ page }) => activityApi.listActivity({ page, filter }), filter);
  const { showSkeleton, showContent } = useSkeletonTiming(list.firstLoad);

  // the list works without them
  useEffect(() => {
    let cancelled = false;
    activityApi.getCounts().then(
      (next) => !cancelled && setCounts(next),
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, []);

  function pick(next: ActivityFilter) {
    setFilter(next);
    list.goToPage(1);
  }

  const days = new Map<string, ActivityEntry[]>();
  for (const entry of list.page?.items ?? []) {
    const key = dateKey(new Date(entry.at));
    days.set(key, [...(days.get(key) ?? []), entry]);
  }
  const groups = [...days];

  return (
    <div className="animate-step flex flex-col lg:pt-2">
      <BackLink label={copy.back} onClick={() => navigate('/app/more')} className="lg:mb-[18px]" />
      <div className="mb-3.5 flex items-center justify-between gap-4 lg:mb-[18px]">
        <AuthHeading title={copy.title} description={copy.description} className={wideHeadingClass} />
        {counts && (
          <div className="hidden shrink-0 lg:block">
            <RateChips label={copy.filters} options={FILTERS} value={filter} format={(item) => (item === 'all' ? copy.all : item === 'refused' ? copy.refused(counts.refused) : copy.requests(counts.requests))} onChange={pick} />
          </div>
        )}
      </div>
      {list.failed ? (
        <LoadFailed message={listCopy.loadFailed} retryLabel={listCopy.retry} onRetry={list.retry} />
      ) : showSkeleton ? (
        <ListRowsSkeleton rows={5} withPill={false} />
      ) : !showContent || !list.page ? null : list.page.total === 0 ? (
        <p role="status" className="font-body py-6 text-center text-[14px] text-[#4c5b73]">
          {copy.empty}
        </p>
      ) : (
        <SkeletonReveal>
          <div aria-busy={list.busy || undefined} className={cn('transition-opacity duration-200', list.busy && 'opacity-60')}>
            {desktop ? <ActivityTable groups={groups} /> : <ActivityCards groups={groups} />}
          </div>
          <Pager page={list.page.page} totalPages={list.page.totalPages} onPage={list.goToPage} busy={list.busy} />
        </SkeletonReveal>
      )}
    </div>
  );
}

type Groups = [string, ActivityEntry[]][];

const dayLabel = (key: string) => (key === dateKey(new Date()) ? copy.today(formatDay(key)) : formatDay(key));
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** TODO(design): no screen for answering a request, so it opens that day in the calendar */
const reviewPath = ({ booking }: ActivityEntry) => (booking ? `/app/calendar?who=${booking.staffId}&date=${dateKey(new Date(booking.startsAt))}` : '/app/calendar');

const ICONS = { change: check, refused: block, request: edit };

function ActivityCards({ groups }: { groups: Groups }) {
  return (
    <div className="flex flex-col gap-3.5">
      {groups.map(([key, entries]) => (
        <section key={key} className="flex flex-col gap-3.5">
          <h2 className="font-body text-[13px] font-semibold leading-4 text-[#4c5b73]">{dayLabel(key)}</h2>
          <ul className="flex flex-col gap-2">
            {entries.map((entry) => (
              <li key={entry.id} className={cn('font-body flex min-h-[58px] gap-3 rounded-[14px] px-3.5 py-3', entry.kind === 'refused' ? 'bg-[#ffebeb]' : 'border border-[#dce2eb] bg-white')}>
                <img src={ICONS[entry.kind]} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold leading-[17px] text-[#070b19]">{copy.line(entry.actorName, entry.summary)}</p>
                  {entry.kind === 'refused' ? (
                    <p className="mt-0.5 text-[12px] leading-[15px] text-[#bf2626]">{copy.refusedWhy(entry.actorName)}</p>
                  ) : entry.kind === 'change' && entry.booking ? (
                    <p className="mt-0.5 text-[12px] leading-[15px] text-[#4c5b73]">{copy.booking(entry.booking.service, formatShortTime(entry.booking.startsAt))}</p>
                  ) : (
                    entry.note && <p className="mt-0.5 text-[12px] leading-[15px] break-words text-[#4c5b73]">{copy.quote(entry.note)}</p>
                  )}
                  {entry.kind === 'request' && (
                    <Link to={reviewPath(entry)} className="mt-1 inline-block rounded py-1 text-[12px] font-semibold leading-[15px] text-[#070b19] underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
                      {copy.reviewRequest}
                    </Link>
                  )}
                </div>
                <time dateTime={entry.at} className="shrink-0 text-[12px] font-medium leading-[15px] text-[#4c5b73]">
                  {formatShortTime(entry.at)}
                </time>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function whatHappened({ summary, booking, note, kind }: ActivityEntry): string {
  const text = capital(summary);
  if (note) return copy.withNote(text, note);
  return booking && kind === 'change' ? copy.withBooking(text, booking.service, formatShortTime(booking.startsAt)) : text;
}

function ActivityTable({ groups }: { groups: Groups }) {
  const head = 'h-[39px] text-left text-[12px] font-semibold text-[#4c5b73]';
  const today = dateKey(new Date());
  return (
    <div className="overflow-hidden rounded-[20px] border border-[#dce2eb] bg-white">
      <table className="font-body w-full table-fixed border-collapse">
        <thead>
          <tr>
            <th scope="col" className={cn(head, 'w-[110px] pl-5 xl:w-[130px]')}>
              {copy.columns.time}
            </th>
            <th scope="col" className={cn(head, 'w-[130px] xl:w-[170px]')}>
              {copy.columns.who}
            </th>
            <th scope="col" className={head}>
              {copy.columns.what}
            </th>
            <th scope="col" className={cn(head, 'w-[190px] pr-5 xl:w-[220px]')}>
              {copy.columns.result}
            </th>
          </tr>
        </thead>
        <tbody>
          {groups.map(([key, entries]) => (
            <Fragment key={key}>
              {/* the design only has today */}
              {key !== today && (
                <tr className="border-t border-[#dce2eb]">
                  <th scope="rowgroup" colSpan={4} className="h-9 pl-5 text-left text-[12px] font-semibold text-[#4c5b73]">
                    {dayLabel(key)}
                  </th>
                </tr>
              )}
              {entries.map((entry) => (
                <tr key={entry.id} className={cn('h-[57px] border-t border-[#dce2eb]', entry.kind === 'refused' && 'bg-[#fff7f7]')}>
                  <td className="pl-5 text-[13px] font-medium leading-4 text-[#4c5b73]">
                    <time dateTime={entry.at}>{formatShortTime(entry.at)}</time>
                  </td>
                  <td>
                    <span className="flex items-center gap-2 text-[14px] font-semibold leading-[17px] text-[#070b19]">
                      <Avatar name={entry.actorName} className="h-7 w-7 text-[11.2px]" />
                      {entry.actorName}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-[14px] leading-[17px] break-words text-[#070b19]">{whatHappened(entry)}</td>
                  <td className="pr-5">
                    {entry.kind === 'refused' ? (
                      <Tag tone="red">{copy.refusedTag}</Tag>
                    ) : entry.kind === 'change' ? (
                      <Tag tone="green">{copy.saved}</Tag>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Tag tone="yellow">{copy.waiting}</Tag>
                        <Link to={reviewPath(entry)} className="rounded text-[13px] font-semibold leading-4 text-[#00738c] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00738c]">
                          {copy.review}
                        </Link>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
