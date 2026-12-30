import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { Pager } from '@/components/ui/Pager';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { activityCopy } from '@/data/activityCopy';
import { useServerList } from '@/hooks/usePagedList';
import { cn } from '@/lib/cn';
import type { Page } from '@/lib/paging';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { BackButton } from '../commission/PersonRatePage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { usePageTitle } from '@/pages/app/usePageTitle';
import { activityApi, NO_FILTER, type ActivityEntry, type ActivityQuery, type ActivityWeek } from '@/services/activityApi';
import { dateKey } from '@/lib/availability';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { IconButton } from '../alerts/AlertParts';
import { ActivityDetail, ActivityRow, AreaTabs, FilterChips, NothingMatches, SummaryCard, WeekCards } from './ActivityParts';
import { byDay, dayLabel, emptyLine, isFiltered, paramsOf, queryFromParams } from './activityRules';
import { FilterSheet } from './FilterSheet';
import tuning from '@/assets/icons/solar-tuning.svg';
import users from '@/assets/icons/solar-users.svg';

const copy = activityCopy;

/** a request has no screen of its own yet: it opens that day in the calendar */
const reviewPath = ({ booking }: ActivityEntry) => (booking ? `/app/calendar?who=${booking.staffId}&date=${dateKey(new Date(booking.startsAt))}` : '/app/calendar');

// M-46.1 to 46.7: everything done in the business. staff see their own
export function ActivityPage() {
  const { business } = useAppData();
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const [params, setParams] = useSearchParams();
  const picked = (useLocation().state as { entryId?: string } | null)?.entryId ?? null;
  const staff = business.viewer.role === 'staff';
  const viewer = business.viewer.displayName;
  const query = queryFromParams(params);
  const key = params.toString();
  const list = useServerList<ActivityEntry>(({ page }) => activityApi.listActivity({ page, query }), key);
  const page = list.page as (Page<ActivityEntry> & { amount: number }) | null;
  const { showSkeleton, showContent } = useSkeletonTiming(list.firstLoad);
  const [week, setWeek] = useState<ActivityWeek | null>(null);
  const [people, setPeople] = useState<string[]>([]);
  const [filtering, setFiltering] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(picked);
  usePageTitle(staff ? copy.mine : copy.title);

  // the chart and the people only help: the list works without them
  useEffect(() => {
    if (staff) return;
    let current = true;
    activityApi.getWeek().then((next) => current && setWeek(next), () => undefined);
    activityApi.listPeople().then((next) => current && setPeople(next), () => undefined);
    return () => {
      current = false;
    };
  }, [staff]);

  function apply(next: ActivityQuery) {
    setParams(paramsOf(next), { replace: true });
    list.goToPage(1);
    setFiltering(false);
  }

  const filtered = isFiltered(query);
  const items = page?.items ?? [];
  const selected = desktop ? (items.find((entry) => entry.id === selectedId) ?? items[0] ?? null) : null;
  const open = (entry: ActivityEntry) => (desktop ? setSelectedId(entry.id) : navigate(`/app/activity/${entry.id}`, { state: { from: key } }));

  const filterButton = !staff && <IconButton icon={tuning} label={copy.filter} onClick={() => setFiltering(true)} />;
  const top = staff ? null : filtered ? <FilterChips query={query} onChange={apply} /> : <AreaTabs value={query.area} onChange={(area) => apply({ ...query, area })} />;

  return (
    <div className="font-body flex flex-col gap-5 lg:gap-6 lg:pt-2">
      {!desktop && <BackButton label={copy.back} onClick={() => navigate('/app/more')} />}
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-head text-[32px] font-semibold leading-[44px] text-[#070b19] lg:leading-[48px]">{staff ? copy.mine : copy.title}</h1>
        <div className="flex items-center gap-3">
          {desktop && top}
          {filterButton}
        </div>
      </div>
      {staff && (
        <p className="-mt-1 flex gap-2 text-[13px] leading-4 text-[#666666]">
          <img src={users} alt="" aria-hidden="true" className="h-4 w-4 shrink-0 opacity-60" />
          {copy.mineNote(business.ownerName)}
        </p>
      )}
      {!desktop && top}

      {list.failed ? (
        <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={list.retry} />
      ) : showSkeleton || !page || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={5} withIcon withPill={false} />
      ) : (
        <SkeletonReveal className="flex flex-col gap-5 lg:gap-6">
          {!staff && (filtered ? page.total > 0 && <SummaryCard query={query} total={page.total} amount={page.amount} /> : week && <WeekCards week={week} onRefused={() => apply({ ...NO_FILTER, refusedOnly: true })} />)}
          {page.total === 0 ? (
            <NothingMatches line={filtered || query.area ? emptyLine(query) : copy.empty.none} onClear={filtered || query.area ? () => apply(NO_FILTER) : undefined} />
          ) : (
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
              <div aria-busy={list.busy || undefined} className={cn('transition-opacity duration-200', list.busy && 'opacity-60')}>
                <div className="flex flex-col gap-5">
                  {byDay(items).map(([day, entries]) => (
                    <section key={day} aria-label={dayLabel(day)}>
                      <h2 className="mb-2.5 text-[13px] font-medium text-[#666666]">{dayLabel(day)}</h2>
                      <ul className="flex flex-col gap-1 rounded-[24px] bg-white p-1.5">
                        {entries.map((entry) => (
                          <ActivityRow key={entry.id} entry={entry} viewer={viewer} nameless={Boolean(query.who)} selected={entry.id === selected?.id} menu={!desktop} onOpen={open} />
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
                <Pager page={page.page} totalPages={page.totalPages} onPage={list.goToPage} busy={list.busy} />
              </div>
              {selected && (
                <div className="sticky top-24">
                  <ActivityDetail key={selected.id} entry={selected} viewer={viewer} panel onReview={!staff ? () => navigate(reviewPath(selected)) : undefined} />
                </div>
              )}
            </div>
          )}
        </SkeletonReveal>
      )}
      {filtering && <FilterSheet query={query} people={people} onApply={apply} onClose={() => setFiltering(false)} />}
    </div>
  );
}

// M-46.4 and 46.5 on phones. desktop shows it beside the list instead
export function ActivityEntryPage() {
  const { business } = useAppData();
  const { entryId = '' } = useParams();
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '';
  const { state, retry, showSkeleton, showContent } = useLoad<ActivityEntry>(() => activityApi.getEntry(entryId));
  usePageTitle(copy.title);
  const back = () => navigate(`/app/activity${from ? `?${from}` : ''}`);

  if (desktop) return <Navigate to={`/app/activity${from ? `?${from}` : ''}`} replace state={{ entryId }} />;
  if (state.status === 'failed') {
    return (
      <div className="flex flex-col gap-5">
        <LoadFailed message={copy.detail.notFound} retryLabel={copy.retry} onRetry={retry} />
      </div>
    );
  }
  if (state.status !== 'ready' || !showContent) return showSkeleton ? <ListRowsSkeleton rows={4} withPill={false} /> : null;
  const entry = state.data;
  if (!entry) return <NotFoundPage embedded />;
  return (
    <SkeletonReveal>
      <ActivityDetail
        entry={entry}
        viewer={business.viewer.displayName}
        onBack={back}
        onReview={business.viewer.role === 'owner' ? () => navigate(reviewPath(entry)) : undefined}
      />
    </SkeletonReveal>
  );
}
