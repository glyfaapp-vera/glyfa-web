import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading, AuthFootnote } from '@/components/auth/AuthHeading';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { FeedbackModal } from '@/components/ui/FeedbackModal';
import { ListRow, Pill } from '@/components/ui/ListRow';
import { ServerPagedList } from '@/components/ui/PagedList';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { TEAM_HERO_IMAGE_URL } from '@/data/assets';
import { staffCopy, teamCopy, teamHeroCopy } from '@/data/teamCopy';
import { useServerList } from '@/hooks/usePagedList';
import { formatDayTime } from '@/lib/time';
import { cn } from '@/lib/cn';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AuthApiError } from '@/services/authTypes';
import { teamApi, type PermissionChange, type StaffPreview, type Team } from '@/services/teamApi';
import { StepActions, stepRootClass } from '../shared/StepActions';
import { useFlowStep } from '../useFlowStep';
import { StaffHomePreview } from './StaffHomePreview';

type TeamStep = 'list' | 'permissions' | 'changes' | 'preview';

const SLUGS: Record<TeamStep, string> = {
  list: '',
  permissions: 'permissions',
  changes: 'changes',
  preview: 'preview',
};

const BACK: Partial<Record<TeamStep, TeamStep | 'more'>> = {
  list: 'more',
  permissions: 'list',
  changes: 'permissions',
  preview: 'permissions',
};

type Load = { status: 'loading' } | { status: 'failed' } | { status: 'forbidden' } | { status: 'ready'; team: Team };

// staff get the owner-only notice on every team URL
export function TeamFlow() {
  const navigate = useNavigate();
  const { step, goTo } = useFlowStep('/app/team', SLUGS);
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const { showSkeleton } = useSkeletonTiming(load.status === 'loading');

  const fetchTeam = useCallback(async () => {
    setLoad({ status: 'loading' });
    try {
      setLoad({ status: 'ready', team: await teamApi.getTeam() });
    } catch (error) {
      setLoad({ status: error instanceof AuthApiError && error.code === 'forbidden' ? 'forbidden' : 'failed' });
    }
  }, []);

  useEffect(() => {
    void fetchTeam();
  }, [fetchTeam]);

  if (step === null) return <NotFoundPage />;
  if (load.status === 'forbidden') return <Navigate to="/app/locked" replace />;

  const hero = { ...teamHeroCopy.owner, imageUrl: TEAM_HERO_IMAGE_URL };
  const back = BACK[step];
  const onBack = back === undefined ? undefined : back === 'more' ? () => navigate('/app/more') : () => goTo(back);
  const firstStaff = load.status === 'ready' ? load.team.members.find((member) => member.role === 'staff') : undefined;

  let content;
  if (load.status !== 'ready') {
    content = (
      <>
        <AuthHeading title={teamCopy.list.title} />
        {load.status === 'failed' ? (
          <>
            <Callout tone="error" live>
              {teamCopy.list.loadFailed}
            </Callout>
            <Button variant="outline" fullWidth className="mt-4" onClick={() => void fetchTeam()}>
              {teamCopy.list.retry}
            </Button>
          </>
        ) : (
          showSkeleton && <ListRowsSkeleton rows={3} withPill={false} />
        )}
      </>
    );
  } else {
    switch (step) {
      // the list lives in the app now (TeamPage, M-11.1)
      case 'list':
        content = <Navigate to="/app/team" replace />;
        break;
      case 'permissions':
        content = (
          <WhoSeesWhat
            previewName={firstStaff?.name}
            onPreview={() => goTo('preview')}
            onChanges={() => goTo('changes')}
          />
        );
        break;
      case 'changes':
        content = <PermissionChanges />;
        break;
      case 'preview':
        content = firstStaff ? (
          <Preview memberId={firstStaff.id} onBack={() => goTo('permissions')} />
        ) : (
          <Navigate to="/app/team/permissions" replace />
        );
        break;
      default: {
        const unhandled: never = step;
        content = unhandled;
      }
    }
  }

  return (
    <>
      <AuthLayout
        hero={hero}
        onBack={step === 'preview' ? undefined : onBack}
        spacing="compact"
        pinActions
      >
        <div key={step} className="animate-step max-lg:flex max-lg:flex-1 max-lg:flex-col">
          {content}
        </div>
      </AuthLayout>
    </>
  );
}

function WhoSeesWhat({ previewName, onPreview, onChanges }: { previewName?: string; onPreview: () => void; onChanges: () => void }) {
  const copy = teamCopy.permissions;
  const toast = useToast();
  const [showPhones, setShowPhones] = useState<boolean | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    teamApi
      .getPermissions()
      .then((settings) => {
        if (!cancelled) setShowPhones(settings.showPhonesToStaff);
      })
      .catch(() => {
        if (!cancelled) setShowPhones(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function save(on: boolean) {
    setSaving(true);
    try {
      await teamApi.setShowPhonesToStaff(on);
      setShowPhones(on);
      toast(on ? copy.shownToast : copy.hiddenToast);
    } catch {
      toast({ tone: 'error', ...copy.saveFailed });
    } finally {
      setSaving(false);
      setConfirming(false);
    }
  }

  const fixed = [
    { key: 'own', pill: <Pill tone="success">{copy.staffPill}</Pill> },
    { key: 'others', pill: <Pill>{copy.ownerOnlyPill}</Pill> },
    { key: 'record', pill: <Pill>{copy.ownerOnlyPill}</Pill> },
    { key: 'customers', pill: <Pill>{copy.ownerOnlyPill}</Pill> },
  ] as const;

  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />
      <ul className="flex flex-col gap-2.5">
        {fixed.map((row) => (
          <li key={row.key}>
            <ListRow title={copy.rows[row.key].title} description={copy.rows[row.key].description} trailing={row.pill} />
          </li>
        ))}
        <li>
          <ListRow
            title={copy.rows.phones.title}
            description={copy.rows.phones.description}
            className={cn(showPhones && 'border-[#e8e2a8] bg-[#fefde8]')}
            trailing={
              <Switch
                checked={Boolean(showPhones)}
                disabled={showPhones === null || saving}
                label={copy.rows.phones.title}
                // only turning numbers on needs confirming
                onChange={(on) => (on ? setConfirming(true) : void save(false))}
              />
            }
          />
        </li>
      </ul>
      <StepActions>
        {previewName && (
          <Button variant="outline" fullWidth onClick={onPreview}>
            {copy.seeWhat(previewName)}
          </Button>
        )}
        <TextLink className="mt-1" onClick={onChanges}>
          {copy.changes}
        </TextLink>
      </StepActions>

      <FeedbackModal
        open={confirming}
        title={copy.confirm.title}
        description={copy.confirm.description}
        primaryLabel={copy.confirm.turnOn}
        secondaryLabel={copy.confirm.cancel}
        primaryDisabled={saving}
        onPrimary={() => void save(true)}
        onClose={() => setConfirming(false)}
      >
        <p className="font-body text-[11.5px] text-[#5b6475]">{copy.confirm.recorded}</p>
      </FeedbackModal>
    </div>
  );
}

// pages only, no search
function PermissionChanges() {
  const copy = teamCopy.changes;
  const list = useServerList<PermissionChange>(({ page }) => teamApi.getPermissionChanges({ page }));

  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />
      <ServerPagedList
        list={list}
        empty={copy.empty}
        getKey={(change) => change.id}
        renderItem={(change) => (
          <ListRow title={change.summary} description={`${change.actorName} (${change.actorRole}) · ${formatDayTime(change.at)}`} />
        )}
      />
      <StepActions>
        <AuthFootnote>{copy.footnote}</AuthFootnote>
      </StepActions>
    </div>
  );
}

function Preview({ memberId, onBack }: { memberId: string; onBack: () => void }) {
  const copy = teamCopy.preview;
  const [preview, setPreview] = useState<StaffPreview | null>(null);

  useEffect(() => {
    let cancelled = false;
    teamApi
      .getStaffPreview(memberId)
      .then((result) => {
        if (!cancelled) setPreview(result);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [memberId]);

  const { showSkeleton, showContent } = useSkeletonTiming(preview === null);

  return (
    <div className={stepRootClass}>
      <BackLink label={copy.back} onClick={onBack} />
      {preview && showContent ? (
        <SkeletonReveal>
          <Callout tone="notice" title={copy.noticeTitle(preview.name)} className="mb-5">
            {copy.noticeBody}
          </Callout>
          <AuthHeading title={staffCopy.greeting(preview.name)} description={staffCopy.previewSubtitle} />
          <StaffHomePreview bookings={preview.bookings} />
        </SkeletonReveal>
      ) : (
        showSkeleton && <ListRowsSkeleton rows={3} />
      )}
    </div>
  );
}

