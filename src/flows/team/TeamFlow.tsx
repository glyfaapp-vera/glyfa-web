import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { AuthHeading, AuthFootnote } from '@/components/auth/AuthHeading';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { FeedbackModal } from '@/components/ui/FeedbackModal';
import { ListRow, Pill } from '@/components/ui/ListRow';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { TEAM_HERO_IMAGE_URL } from '@/data/assets';
import { staffCopy, teamCopy, teamHeroCopy } from '@/data/teamCopy';
import { formatPhoneForDisplay, checkNigerianPhone } from '@/lib/phone';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { formatDayTime } from '@/lib/time';
import { cn } from '@/lib/cn';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AuthApiError } from '@/services/authTypes';
import { teamApi, type PermissionChange, type StaffPreview, type Team } from '@/services/teamApi';
import { StepActions, stepRootClass } from '../shared/StepActions';
import { useFlowStep } from '../useFlowStep';
import { StaffHomeBody } from './StaffHomeBody';
import { TickIllustration } from '../security/SecurityIcons';

type TeamStep = 'list' | 'add' | 'invited' | 'permissions' | 'changes' | 'preview';

const SLUGS: Record<TeamStep, string> = {
  list: '',
  add: 'add',
  invited: 'invited',
  permissions: 'permissions',
  changes: 'changes',
  preview: 'preview',
};

const BACK: Partial<Record<TeamStep, TeamStep | 'more'>> = {
  list: 'more',
  add: 'list',
  permissions: 'list',
  changes: 'permissions',
  preview: 'permissions',
};

type Load = { status: 'loading' } | { status: 'failed' } | { status: 'forbidden' } | { status: 'ready'; team: Team };

// M-45 owner side: team list, add a staff member, who can see what, permission changes and the
// staff preview. staff get "Not available to staff" on every address here, including direct links
export function TeamFlow() {
  const navigate = useNavigate();
  const { step, goTo } = useFlowStep('/app/team', SLUGS);
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [invitedName, setInvitedName] = useState<string | null>(null);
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
  if (step === 'invited' && !invitedName) return <Navigate to="/app/team" replace />;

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
    const { team } = load;
    switch (step) {
      case 'list':
        content = <TeamList team={team} onAdd={() => goTo('add')} onPermissions={() => goTo('permissions')} />;
        break;
      case 'add':
        content = (
          <AddStaff
            team={team}
            onCancel={() => goTo('list')}
            onInvited={(name) => {
              setInvitedName(name);
              goTo('invited', { replace: true });
            }}
          />
        );
        break;
      case 'invited':
        content = (
          <div className={`${stepRootClass} text-center`}>
            <TickIllustration />
            <AuthHeading title={teamCopy.invited.title(invitedName!)} description={teamCopy.invited.description} />
            <Callout tone="success" title={teamCopy.invited.roleTitle} className="text-left">
              {teamCopy.invited.roleBody(invitedName!)}
            </Callout>
            <StepActions>
              <Button fullWidth onClick={() => goTo('permissions', { replace: true })}>
                {teamCopy.invited.review}
              </Button>
              <TextLink className="mt-1" onClick={() => goTo('list', { replace: true })}>
                {teamCopy.invited.back}
              </TextLink>
            </StepActions>
          </div>
        );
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
    <AuthLayout
      hero={hero}
      onBack={step === 'preview' ? undefined : onBack}
      spacing={step === 'invited' ? 'centered' : 'compact'}
      pinActions
    >
      <div key={step} className="animate-step max-lg:flex max-lg:flex-1 max-lg:flex-col">
        {content}
      </div>
    </AuthLayout>
  );
}

function TeamList({ team, onAdd, onPermissions }: { team: Team; onAdd: () => void; onPermissions: () => void }) {
  const copy = teamCopy.list;
  const owner = team.members.find((member) => member.role === 'owner');
  const staff = team.members.filter((member) => member.role === 'staff');
  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description(staff.length, team.plan.staffLimit, team.plan.name)} />
      <ul className="flex flex-col gap-2.5">
        {owner && (
          <li>
            {/* design: the owner row is cyan, staff rows cream */}
            <ListRow title={copy.you(owner.name)} description={copy.ownerLine} className="border-[#22d3ee]/60 bg-[#00f0ff] lg:bg-[#67e8f9]" />
          </li>
        )}
        {staff.map((member) => (
          <li key={member.id}>
            <ListRow
              title={member.name}
              description={copy.staffLine(member.title, formatPhoneForDisplay(member.phone))}
              className="border-[#e8e2a8] bg-[#fefde8]"
            />
          </li>
        ))}
      </ul>
      <StepActions>
        <Button fullWidth onClick={onAdd}>
          {copy.add}
        </Button>
        <Button variant="outline" fullWidth onClick={onPermissions}>
          {copy.whoSeesWhat}
        </Button>
      </StepActions>
    </div>
  );
}

function AddStaff({ team, onCancel, onInvited }: { team: Team; onCancel: () => void; onInvited: (name: string) => void }) {
  const copy = teamCopy.add;
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [touched, setTouched] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const digits = phone.replace(/\D/g, '');
  const complete = digits.length === 11 || (digits.startsWith('234') && digits.length === 13);
  // design: the field turns red once a short number has been typed and left
  const incomplete = touched && digits.length > 0 && !complete;
  const shownError = phoneError ?? (incomplete ? copy.errors.phoneIncomplete : null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || !name.trim() || !complete) return;
    const check = checkNigerianPhone(phone);
    if (!check.ok) {
      setPhoneError(copy.errors.phoneInvalid);
      return;
    }
    if (team.members.some((member) => member.phone === check.e164)) {
      setPhoneError(copy.errors.phoneTaken);
      return;
    }
    setSending(true);
    setFailed(null);
    try {
      await teamApi.inviteStaff({ name: name.trim(), phone: check.e164 });
      onInvited(name.trim());
    } catch (error) {
      setFailed(requestErrorMessage(error));
      setSending(false);
    }
  }

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(event)} className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />
      <div className="flex flex-col gap-4">
        <TextField label={copy.nameLabel} autoFocus autoComplete="off" maxLength={40} value={name} onChange={(event) => setName(event.target.value)} />
        <TextField
          label={copy.phoneLabel}
          type="tel"
          inputMode="tel"
          autoComplete="off"
          placeholder="0803 111 2233"
          value={phone}
          onChange={(event) => {
            setPhone(event.target.value);
            setPhoneError(null);
          }}
          onBlur={() => setTouched(true)}
          hasError={Boolean(shownError)}
          helperText={shownError ?? copy.phoneHelper}
        />
        <ListRow title={copy.roleTitle} description={copy.roleDescription} trailing={<Pill>{copy.rolePill}</Pill>} />
      </div>
      {failed && (
        <Callout tone="error" live className="mt-4">
          {failed}
        </Callout>
      )}
      <StepActions>
        {/* design: Send stays disabled until the number is a full 11 digits */}
        <Button type="submit" fullWidth loading={sending} disabled={!name.trim() || !complete}>
          {copy.submit}
        </Button>
        <TextLink className="mt-1" disabled={sending} onClick={onCancel}>
          {copy.cancel}
        </TextLink>
      </StepActions>
    </form>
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
                // design: turning numbers on needs a confirmation, turning them off doesn't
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

function PermissionChanges() {
  const copy = teamCopy.changes;
  const [changes, setChanges] = useState<PermissionChange[] | null>(null);
  const { showSkeleton, showContent } = useSkeletonTiming(changes === null);

  useEffect(() => {
    let cancelled = false;
    teamApi
      .getPermissionChanges()
      .then((result) => {
        if (!cancelled) setChanges(result);
      })
      .catch(() => {
        if (!cancelled) setChanges([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />
      {showSkeleton && <ListRowsSkeleton rows={4} withPill={false} />}
      {showContent && changes && (
        <SkeletonReveal>
          {changes.length === 0 ? (
            <p className="font-body text-[13px] text-[#5b6475]">{copy.empty}</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {changes.map((change) => (
                <li key={change.id}>
                  <ListRow title={change.summary} description={`${change.actorName} (${change.actorRole}) · ${formatDayTime(change.at)}`} />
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

  return (
    <div className={stepRootClass}>
      <button
        type="button"
        onClick={onBack}
        className="font-head mb-4 inline-flex items-center gap-1 self-start rounded text-[13px] font-semibold text-[#0b0f19] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19]"
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5">
          <path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {copy.back}
      </button>
      {preview ? (
        <>
          <Callout tone="notice" title={copy.noticeTitle(preview.name)} className="mb-5">
            {copy.noticeBody}
          </Callout>
          <AuthHeading title={staffCopy.greeting(preview.name)} description={staffCopy.previewSubtitle} />
          <StaffHomeBody bookings={preview.bookings} preview />
        </>
      ) : (
        <ListRowsSkeleton rows={3} />
      )}
    </div>
  );
}

