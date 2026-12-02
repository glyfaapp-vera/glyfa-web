import { useCallback, useEffect, useState } from 'react';
import { AuthFootnote, AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ListRow } from '@/components/ui/ListRow';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { businessCopy } from '@/data/businessCopy';
import { formatDayTime } from '@/lib/time';
import { businessApi, type ProfileChange } from '@/services/businessApi';
import { StepActions, stepRootClass } from '../shared/StepActions';

const copy = businessCopy.history;

export function HistoryStep() {
  const [changes, setChanges] = useState<ProfileChange[] | null>(null);
  const [failed, setFailed] = useState(false);
  const loading = changes === null && !failed;
  const { showSkeleton, showContent } = useSkeletonTiming(loading);

  const load = useCallback(async () => {
    setFailed(false);
    setChanges(null);
    try {
      setChanges(await businessApi.getProfileHistory());
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />

      {showSkeleton && <ListRowsSkeleton rows={4} withPill={false} />}

      {failed && (
        <>
          <Callout tone="error" live>
            {copy.loadFailed}
          </Callout>
          <Button variant="outline" fullWidth className="mt-4" onClick={() => void load()}>
            {businessCopy.overview.retry}
          </Button>
        </>
      )}

      {showContent && changes && (
        <SkeletonReveal>
          {changes.length === 0 ? (
            <p className="font-body text-[14px] text-[#5b6475]">{copy.empty}</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {changes.map((change) => (
                <li key={change.id}>
                  <ListRow
                    title={change.summary}
                    description={`${businessCopy.actor(change.actorName, change.actorRole)} · ${formatDayTime(change.at)}`}
                  />
                </li>
              ))}
            </ul>
          )}
        </SkeletonReveal>
      )}

      <StepActions>
        <AuthFootnote>{copy.footnote}</AuthFootnote>
      </StepActions>
    </div>
  );
}
