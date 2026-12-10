import { AuthFootnote, AuthHeading } from '@/components/auth/AuthHeading';
import { ListRow } from '@/components/ui/ListRow';
import { ServerPagedList } from '@/components/ui/PagedList';
import { businessCopy } from '@/data/businessCopy';
import { useServerList } from '@/hooks/usePagedList';
import { formatDayTime } from '@/lib/time';
import { businessApi, type ProfileChange } from '@/services/businessApi';
import { StepActions, stepRootClass } from '../shared/StepActions';

const copy = businessCopy.history;

// pages only, no search
export function HistoryStep() {
  const list = useServerList<ProfileChange>(({ page }) => businessApi.getProfileHistory({ page }));

  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />

      <ServerPagedList
        list={list}
        empty={copy.empty}
        loadFailed={copy.loadFailed}
        getKey={(change) => change.id}
        renderItem={(change) => (
          <ListRow
            title={change.summary}
            description={`${businessCopy.actor(change.actorName, change.actorRole)} · ${formatDayTime(change.at)}`}
          />
        )}
      />

      <StepActions>
        <AuthFootnote>{copy.footnote}</AuthFootnote>
      </StepActions>
    </div>
  );
}
