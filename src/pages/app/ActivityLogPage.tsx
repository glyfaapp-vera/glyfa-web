import { Navigate } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { GreetingBanner } from '@/components/app/GreetingBanner';
import { ListRow } from '@/components/ui/ListRow';
import { ServerPagedList } from '@/components/ui/PagedList';
import { SearchField } from '@/components/ui/SearchField';
import { businessCopy } from '@/data/businessCopy';
import { activityCopy as copy, searchCopy } from '@/data/listCopy';
import { useServerList } from '@/hooks/usePagedList';
import { formatDayTime } from '@/lib/time';
import { activityApi, type ActivityEntry } from '@/services/activityApi';
import { usePageTitle } from './usePageTitle';

// DESIGN-PENDING: no Figma for this screen yet. owner only; staff get the locked page
export function ActivityLogPage() {
  const { business } = useAppData();
  usePageTitle(copy.title);
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  return <ActivityList />;
}

function ActivityList() {
  const list = useServerList<ActivityEntry>((input) => activityApi.listActivity(input));

  return (
    <div className="animate-step flex flex-col">
      <GreetingBanner title={copy.title} subtitle={copy.subtitle} />
      <SearchField value={list.query} onChange={list.setQuery} label={searchCopy.activity} className="mt-4 mb-4 lg:max-w-[420px]" />
      <ServerPagedList
        list={list}
        empty={copy.empty}
        getKey={(entry) => entry.id}
        renderItem={(entry) => (
          <ListRow
            title={entry.summary}
            description={`${businessCopy.actor(entry.actorName, entry.actorRole)} · ${formatDayTime(entry.at)}`}
          />
        )}
      />
    </div>
  );
}
