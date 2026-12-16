import { useState } from 'react';
import { useNavigate } from 'react-router';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { Pager } from '@/components/ui/Pager';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { StatTile } from '@/components/ui/StatTile';
import { useToast } from '@/components/ui/Toast';
import { removeStaffCopy } from '@/data/removeStaffCopy';
import { dateKey } from '@/lib/availability';
import { cn } from '@/lib/cn';
import { csvFile } from '@/lib/csv';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { saveFile } from '@/lib/saveFile';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { removeStaffApi, type PastVisit, type PastWork } from '@/services/removeStaffApi';
import { formatShortTime } from '../calendar/calendarRules';
import { Avatar } from '../customers/CustomerParts';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { Tag, wideHeadingClass } from '../hours/HoursParts';
import { visitWhen } from './removalRules';

const copy = removeStaffCopy.pastWork;

// M-35.9: what someone did stays after they leave
export function PastWorkPage({ memberId }: { memberId: string }) {
  const navigate = useNavigate();
  const toast = useToast();
  const desktop = useIsDesktop();
  const { state, retry, showSkeleton, showContent } = useLoad<PastWork>(() => removeStaffApi.getPastWork(memberId, { page: 1 }));
  // the page they turned to. the first one comes with the rest
  const [turned, setTurned] = useState<PastWork | null>(null);
  const [busy, setBusy] = useState(false);
  const work = turned ?? (state.status === 'ready' ? state.data : null);

  async function goToPage(page: number) {
    setBusy(true);
    try {
      setTurned(await removeStaffApi.getPastWork(memberId, { page }));
    } catch (error) {
      toast({ tone: 'error', title: copy.loadFailed, description: requestErrorMessage(error) });
    }
    setBusy(false);
  }

  async function download(name: string) {
    setBusy(true);
    try {
      const visits = await removeStaffApi.getAllPastVisits(memberId);
      const { date, customer, service, status } = copy.columns;
      const rows = visits.map((visit) => [`${dateKey(new Date(visit.startsAt))} ${formatShortTime(visit.startsAt)}`, visit.customerFirstName, visit.service, copy.done]);
      saveFile(csvFile([[date, customer, service, status], ...rows], copy.fileName(name)));
    } catch (error) {
      toast({ tone: 'error', title: copy.downloadFailed, description: requestErrorMessage(error) });
    }
    setBusy(false);
  }

  const tile = 'lg:rounded-[18px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-[18px] lg:[&>p:first-child]:text-[24px] lg:[&>p:first-child]:leading-9 lg:[&>p:last-child]:text-[13px] lg:[&>p:last-child]:leading-4';
  return (
    <div className="animate-step flex flex-col lg:pt-2">
      <BackLink label={copy.back} onClick={() => navigate('/app/record')} className="lg:mb-[18px]" />
      {state.status === 'failed' ? (
        <LoadFailed message={copy.loadFailed} retryLabel={removeStaffCopy.profile.retry} onRetry={retry} />
      ) : !work || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={5} />
      ) : (
        <SkeletonReveal>
          <div className="mb-3.5 flex items-center justify-between gap-4 lg:mb-[18px]">
            <AuthHeading title={copy.title(work.name)} description={copy.description} className={wideHeadingClass} />
            <Button variant="outline" className="hidden shrink-0 lg:inline-flex lg:h-[42px]" disabled={busy || work.visits === 0} onClick={() => void download(work.name)}>
              <ButtonIcon name="download" />
              {copy.download}
            </Button>
          </div>
          <div className="mb-3.5 grid grid-cols-2 gap-2.5 lg:mb-[18px] lg:grid-cols-3 lg:gap-3">
            <StatTile value={work.visits} label={copy.visits(work.visits)} className={tile} />
            <StatTile value={work.customers} label={copy.customers(work.customers)} className={tile} />
            {work.mostBooked && <StatTile value={work.mostBooked} label={copy.mostBooked} className={cn(tile, 'hidden lg:block')} />}
          </div>
          {work.visits === 0 ? (
            <p className="font-body py-6 text-center text-[14px] text-[#4c5b73]">{copy.none}</p>
          ) : (
            <div aria-busy={busy || undefined} className={cn('transition-opacity duration-200', busy && 'opacity-60')}>
              {desktop ? <VisitsTable visits={work.page.items} name={work.name} /> : <VisitRows visits={work.page.items} name={work.name} />}
            </div>
          )}
          <Pager page={work.page.page} totalPages={work.page.totalPages} onPage={(page) => void goToPage(page)} busy={busy} />
        </SkeletonReveal>
      )}
    </div>
  );
}

function VisitRows({ visits, name }: { visits: PastVisit[]; name: string }) {
  return (
    <ul className="flex flex-col gap-2">
      {visits.map((visit) => (
        <li key={visit.id} className="font-body flex min-h-[58px] items-center gap-2.5 rounded-[14px] border border-[#dce2eb] bg-white px-3.5 py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold leading-[17px] text-[#070b19]">{copy.row(visitWhen(visit), visit.customerFirstName)}</p>
            <p className="mt-0.5 truncate text-[12px] leading-[15px] text-[#4c5b73]">{copy.with(visit.service, name)}</p>
          </div>
          <Tag tone="green">{copy.done}</Tag>
        </li>
      ))}
    </ul>
  );
}

function VisitsTable({ visits, name }: { visits: PastVisit[]; name: string }) {
  const head = 'h-[39px] text-left text-[12px] font-semibold text-[#4c5b73]';
  return (
    <div className="overflow-hidden rounded-[20px] border border-[#dce2eb] bg-white">
      <table className="font-body w-full table-fixed border-collapse text-[14px] leading-[17px]">
        <thead>
          <tr>
            <th scope="col" className={cn(head, 'w-[180px] pl-5 xl:w-[240px]')}>
              {copy.columns.date}
            </th>
            <th scope="col" className={cn(head, 'w-[160px] xl:w-[200px]')}>
              {copy.columns.customer}
            </th>
            <th scope="col" className={head}>
              {copy.columns.service}
            </th>
            <th scope="col" className={cn(head, 'w-[120px] pr-5')}>
              {copy.columns.status}
            </th>
          </tr>
        </thead>
        <tbody>
          {visits.map((visit) => (
            <tr key={visit.id} className="h-[57px] border-t border-[#dce2eb]">
              <td className="pl-5 text-[#4c5b73]">{visitWhen(visit)}</td>
              <td>
                <span className="flex items-center gap-2 font-semibold text-[#070b19]">
                  <Avatar name={visit.customerFirstName} className="h-7 w-7 text-[11.2px]" />
                  {visit.customerFirstName}
                </span>
              </td>
              <td className="truncate pr-3 text-[#070b19]">{copy.with(visit.service, name)}</td>
              <td className="pr-5">
                <Tag tone="green">{copy.done}</Tag>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
