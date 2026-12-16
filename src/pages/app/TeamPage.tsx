import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { BackLink } from '@/components/app/BackLink';
import { PageCard, pageColumnClass } from '@/components/app/PageCard';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { Callout } from '@/components/ui/Callout';
import { ActionRow, ListRow } from '@/components/ui/ListRow';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { teamCopy } from '@/data/teamCopy';
import { AuthApiError } from '@/services/authTypes';
import { serviceApi } from '@/services/serviceApi';
import { teamApi, type Team } from '@/services/teamApi';
import { usePageTitle } from './usePageTitle';

const copy = teamCopy.list;

type Load =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'forbidden' }
  // services by member id. null when that person's services couldn't be read: the row shows the role only
  | { status: 'ready'; team: Team; services: Record<string, string[] | null> };

// what each person does, by name. the owner always does everything
async function servicesByMember(team: Team): Promise<Record<string, string[] | null>> {
  const entries = await Promise.all(
    team.members.map(async (member) => {
      try {
        const { services } = await serviceApi.getStaffServices(member.id);
        return [member.id, services.filter((service) => service.enabled).map((service) => service.name)] as const;
      } catch {
        return [member.id, null] as const;
      }
    }),
  );
  return Object.fromEntries(entries);
}

// M-11.1. the add, invited and permissions steps stay in TeamFlow at /app/team/<step>
export function TeamPage() {
  const navigate = useNavigate();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const { showSkeleton, showContent } = useSkeletonTiming(load.status === 'loading');
  usePageTitle(copy.title);

  const fetchTeam = useCallback(async () => {
    setLoad({ status: 'loading' });
    try {
      const team = await teamApi.getTeam();
      setLoad({ status: 'ready', team, services: await servicesByMember(team) });
    } catch (error) {
      setLoad({ status: error instanceof AuthApiError && error.code === 'forbidden' ? 'forbidden' : 'failed' });
    }
  }, []);

  useEffect(() => {
    void fetchTeam();
  }, [fetchTeam]);

  if (load.status === 'forbidden') return <Navigate to="/app/locked" replace />;

  const heading = (
    <>
      <BackLink label={copy.back} onClick={() => navigate('/app/more')} />
      <AuthHeading
        title={copy.title}
        description={load.status === 'ready' ? copy.description(load.team.members.filter((m) => m.role === 'staff').length, load.team.plan) : undefined}
      />
    </>
  );

  if (load.status === 'failed') {
    return (
      <div className={`${pageColumnClass} animate-step`}>
        {heading}
        <Callout tone="error" live>
          {copy.loadFailed}
        </Callout>
        <Button variant="outline" fullWidth className="mt-4 lg:w-auto lg:self-start" onClick={() => void fetchTeam()}>
          {copy.retry}
        </Button>
      </div>
    );
  }

  if (load.status !== 'ready') {
    return (
      <div className={pageColumnClass}>
        {heading}
        {showSkeleton && <ListRowsSkeleton rows={4} withPill={false} />}
      </div>
    );
  }
  if (!showContent) return null;

  const { team, services } = load;
  const owner = team.members.find((member) => member.role === 'owner');
  const staff = team.members.filter((member) => member.role === 'staff');

  return (
    <SkeletonReveal>
      <div className={pageColumnClass}>
        {heading}
        <PageCard>
          <ul className="flex flex-col gap-2.5">
            {owner && (
              <li>
                <ListRow
                  title={copy.you(owner.name)}
                  description={copy.line(copy.owner, services[owner.id] ?? null)}
                  className="border-[#007782] bg-[#00f0ff] shadow-[inset_2.7px_4.5px_3.6px_#99f9ff]"
                />
              </li>
            )}
            {staff.map((member) => (
              <li key={member.id}>
                <ActionRow
                  title={member.name}
                  description={copy.line(member.title ?? copy.staff, services[member.id] ?? null)}
                  onClick={() => navigate(`/app/staff/${member.id}/services`)}
                />
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-col gap-2.5 lg:flex-row lg:gap-3">
            <Button fullWidth className="lg:w-[260px]" onClick={() => navigate('/app/team/add')}>
              <ButtonIcon name="plus" />
              {copy.add}
            </Button>
            {/* TODO(design): M-34 and M-36 go back to Team, but the Team design has no way in to them */}
            <Button variant="outline" fullWidth className="lg:w-[160px]" onClick={() => navigate('/app/team-hours')}>
              {copy.hours}
            </Button>
            <Button variant="outline" fullWidth className="lg:w-[160px]" onClick={() => navigate('/app/commission')}>
              {copy.commission}
            </Button>
          </div>
        </PageCard>
      </div>
    </SkeletonReveal>
  );
}
