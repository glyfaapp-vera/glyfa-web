import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { PageCard, pageColumnClass } from '@/components/app/PageCard';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { Callout } from '@/components/ui/Callout';
import { ListRow } from '@/components/ui/ListRow';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { teamCopy } from '@/data/teamCopy';
import { formatNaira } from '@/flows/services/serviceRules';
import { TickIllustration } from '@/flows/security/SecurityIcons';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AuthApiError } from '@/services/authTypes';
import { serviceApi, type StaffServiceRow, type StaffServices } from '@/services/serviceApi';
import { usePageTitle } from './usePageTitle';

const copy = teamCopy.staffServices;
const savedCopy = teamCopy.staffServicesSaved;

type Load = { status: 'loading' } | { status: 'ready'; data: StaffServices } | { status: 'not-found' } | { status: 'forbidden' } | { status: 'failed' };

/** what the saved screen shows, passed in the navigation */
interface SavedState {
  name: string;
  services: string[];
  /** one they do, for the preview */
  previewServiceId: string | null;
}

// M-11.2 (tick what a staff member does) and M-11.4 (saved). owner only
export function StaffServicesPage() {
  const { memberId = '', step } = useParams();
  if (step === 'saved') return <SavedStep memberId={memberId} />;
  if (step !== undefined) return <NotFoundPage />;
  return <ServicesStep memberId={memberId} />;
}

// the notice under the list: what this person earns and what the business keeps
function earningsLine(name: string, enabled: StaffServiceRow[]) {
  const first = enabled[0];
  if (!first) return copy.earnsNone(name);
  return copy.earnsBody(name, formatNaira(first.staffEarns), formatNaira(first.businessKeeps), first.name);
}

function ServicesStep({ memberId }: { memberId: string }) {
  const navigate = useNavigate();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const { showSkeleton, showContent } = useSkeletonTiming(load.status === 'loading');
  const name = load.status === 'ready' ? load.data.member.name : '';
  usePageTitle(name || teamCopy.list.title);

  const fetchServices = useCallback(async () => {
    setLoad({ status: 'loading' });
    try {
      const data = await serviceApi.getStaffServices(memberId);
      setChosen(new Set(data.services.filter((service) => service.enabled).map((service) => service.serviceId)));
      setLoad({ status: 'ready', data });
    } catch (error) {
      const code = error instanceof AuthApiError ? error.code : null;
      setLoad({ status: code === 'not-found' ? 'not-found' : code === 'forbidden' ? 'forbidden' : 'failed' });
    }
  }, [memberId]);

  useEffect(() => {
    void fetchServices();
  }, [fetchServices]);

  if (load.status === 'not-found') return <NotFoundPage />;
  if (load.status === 'forbidden') return <Navigate to="/app/locked" replace />;
  // the owner always does everything, there's nothing to set
  if (load.status === 'ready' && load.data.member.role === 'owner') return <Navigate to="/app/team" replace />;

  const back = <BackLink label={copy.back} onClick={() => navigate('/app/team')} />;

  if (load.status === 'failed') {
    return (
      <div className={`${pageColumnClass} animate-step`}>
        {back}
        <Callout tone="error" live>
          {copy.loadFailed}
        </Callout>
        <Button variant="outline" fullWidth className="mt-4 lg:w-auto lg:self-start" onClick={() => void fetchServices()}>
          {copy.retry}
        </Button>
      </div>
    );
  }
  if (load.status !== 'ready') {
    return (
      <div className={pageColumnClass}>
        {back}
        {showSkeleton && <ListRowsSkeleton rows={5} withPill={false} />}
      </div>
    );
  }
  if (!showContent) return null;

  const { member, services } = load.data;
  const enabled = services.filter((service) => chosen.has(service.serviceId));

  async function save() {
    setSaving(true);
    setSaveError(null);
    try {
      const result = await serviceApi.setStaffServices(member.id, [...chosen]);
      const does = result.services.filter((service) => service.enabled);
      const state: SavedState = {
        name: result.member.name,
        services: does.map((service) => service.name),
        previewServiceId: does[0]?.serviceId ?? null,
      };
      navigate(`/app/staff/${member.id}/services/saved`, { replace: true, state });
    } catch (error) {
      setSaveError(requestErrorMessage(error));
      setSaving(false);
    }
  }

  return (
    <SkeletonReveal>
      {/* phones: no tab bar here, so Save sits at the bottom of the screen like the design */}
      <div className={`${pageColumnClass} max-lg:min-h-[calc(100dvh-7rem)]`}>
        {back}
        <AuthHeading title={member.name} description={copy.description(member.title, member.name)} />
        <PageCard className="max-lg:flex-1">
          {services.length === 0 ? (
            <p className="font-body text-[13px] text-[#5b6475]">{copy.noServices}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {services.map((service) => {
                const on = chosen.has(service.serviceId);
                return (
                  <li key={service.serviceId}>
                    <ListRow
                      title={service.name}
                      description={copy.line(
                        formatNaira(service.price),
                        service.minutes,
                        on && service.staffEarns > 0 ? formatNaira(service.staffEarns) : null,
                      )}
                      trailing={
                        <Switch
                          size="lg"
                          checked={on}
                          disabled={saving}
                          label={copy.toggle(member.name, service.name)}
                          onChange={(next) =>
                            setChosen((previous) => {
                              const updated = new Set(previous);
                              if (next) updated.add(service.serviceId);
                              else updated.delete(service.serviceId);
                              return updated;
                            })
                          }
                        />
                      }
                    />
                  </li>
                );
              })}
            </ul>
          )}
          {services.length > 0 && (
            <Callout tone="info" title={copy.earnsTitle} className="mt-4">
              {earningsLine(member.name, enabled)}{' '}
              <Link to={`/app/commission/person/${member.id}`} className="font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19]">
                {copy.setRate(member.name)}
              </Link>
            </Callout>
          )}
          {saveError && (
            <Callout tone="error" title={copy.saveFailed} live className="mt-4">
              {saveError}
            </Callout>
          )}
          <div className="mt-6 flex flex-col max-lg:mt-auto max-lg:pt-6">
            <Button fullWidth className="lg:w-[260px]" loading={saving} disabled={services.length === 0} onClick={() => void save()}>
              <ButtonIcon name="check" />
              {copy.save(member.name)}
            </Button>
          </div>
        </PageCard>
      </div>
    </SkeletonReveal>
  );
}

function SavedStep({ memberId }: { memberId: string }) {
  const navigate = useNavigate();
  const saved = useLocation().state as SavedState | null;
  const { bookingPageUrl } = useAppData().business;
  usePageTitle(saved ? savedCopy.title(saved.name) : teamCopy.list.title);
  // a refresh or a typed URL has nothing to show
  if (!saved) return <Navigate to={`/app/staff/${memberId}/services`} replace />;

  return (
    // desktop: a 560px card in the middle of the page. phones: the button sits at the bottom
    <div className="animate-step flex flex-col max-lg:min-h-[calc(100dvh-7rem)] lg:min-h-[calc(100vh-180px)] lg:items-center lg:justify-center">
      <PageCard className="text-center max-lg:flex-1 lg:w-full lg:max-w-[560px]">
        <TickIllustration />
        <AuthHeading title={savedCopy.title(saved.name)} description={savedCopy.description(saved.name, saved.services)} />
        <Callout tone="success" title={savedCopy.keptTitle} className="text-left">
          {savedCopy.keptBody}
        </Callout>
        <div className="mt-6 flex flex-col gap-2.5 max-lg:mt-auto max-lg:pt-6">
          <Button fullWidth onClick={() => navigate('/app/team')}>
            <ButtonIcon name="arrow-left" />
            {savedCopy.backToTeam}
          </Button>
          {bookingPageUrl && (
            <Button variant="outline" fullWidth onClick={() => window.open(`${bookingPageUrl}/${saved.previewServiceId ?? 'services'}`, '_blank', 'noopener')}>
              <ButtonIcon name="eye" />
              {savedCopy.preview}
            </Button>
          )}
        </div>
      </PageCard>
    </div>
  );
}
