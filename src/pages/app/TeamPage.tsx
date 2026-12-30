import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { BackLink } from '@/components/app/BackLink';
import { Button } from '@/components/ui/Button';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { PopMenu } from '@/components/ui/PopMenu';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useDialog } from '@/components/ui/useDialog';
import { rosterCopy as copy } from '@/data/teamCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { AuthApiError } from '@/services/authTypes';
import { WEEKDAYS, type Weekday } from '@/services/businessTypes';
import { commissionApi } from '@/services/commissionApi';
import { serviceApi } from '@/services/serviceApi';
import { teamApi, type Team, type TeamInvite, type TeamMember } from '@/services/teamApi';
import { teamHoursApi } from '@/services/teamHoursApi';
import { LoadFailed } from '@/flows/customers/LoadFailed';
import { PersonAvatar } from '@/flows/customerBooking/PersonAvatar';
import { daysAgo, daysLeft, daysLine, inviteExpired } from '@/flows/team/teamRules';
import { usePageTitle } from './usePageTitle';
import add from '@/assets/icons/solar-add-circle.svg';
import chevronRight from '@/assets/icons/solar-chevron-right.svg';
import copyIcon from '@/assets/icons/solar-copy.svg';
import dots from '@/assets/icons/solar-menu-dots.svg';
import info from '@/assets/icons/solar-info.svg';
import pen from '@/assets/icons/solar-pen.svg';
import restart from '@/assets/icons/solar-restart.svg';
import trash from '@/assets/icons/solar-trash-danger.svg';
import shield from '@/assets/icons/solar-shield-check.svg';
import wallet from '@/assets/icons/solar-wallet.svg';

/** what the rows show beside each person. null = couldn't be read, the cell shows a dash */
interface Extras {
  services: Record<string, string[] | null>;
  days: Record<string, Weekday[] | null>;
  commission: Record<string, number | null>;
  defaultPercent: number | null;
}

type Load = { status: 'loading' } | { status: 'failed' } | { status: 'forbidden' } | { status: 'ready'; team: Team; extras: Extras };

/** someone who joined in the last week shows as New until the owner has seen them */
const SEEN_KEY = 'glyfa.team.seen';
const NEW_DAYS = 7;

function readSeen(): string[] {
  try {
    return JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
}

async function loadExtras(team: Team): Promise<Extras> {
  const [services, hours, commission] = await Promise.all([
    Promise.all(
      team.members.map(async (member) => {
        try {
          const { services: list } = await serviceApi.getStaffServices(member.id);
          return [member.id, list.filter((service) => service.enabled).map((service) => service.name)] as const;
        } catch {
          return [member.id, null] as const;
        }
      }),
    ),
    teamHoursApi.getTeamHours().catch(() => null),
    commissionApi.getCommission().catch(() => null),
  ]);
  const days: Extras['days'] = {};
  for (const person of hours ?? []) days[person.id] = WEEKDAYS.filter((day) => person.weekly[day].open);
  const rates: Extras['commission'] = {};
  for (const person of commission?.people ?? []) rates[person.memberId] = person.kind === 'percent' ? (person.value ?? commission?.defaultPercent ?? null) : null;
  return { services: Object.fromEntries(services), days, commission: rates, defaultPercent: commission?.defaultPercent ?? null };
}

// M-31.1, 31.6, 31.8, 31.9: who's waiting to join and who's in the team. adding someone is /app/team/add
export function TeamPage() {
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const toast = useToast();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [busy, setBusy] = useState(false);
  const { showSkeleton, showContent } = useSkeletonTiming(load.status === 'loading');
  usePageTitle(copy.title);

  const fetchTeam = useCallback(async () => {
    try {
      const team = await teamApi.getTeam();
      setLoad({ status: 'ready', team, extras: await loadExtras(team) });
    } catch (error) {
      setLoad({ status: error instanceof AuthApiError && error.code === 'forbidden' ? 'forbidden' : 'failed' });
    }
  }, []);

  useEffect(() => {
    void fetchTeam();
  }, [fetchTeam]);

  // M-31.9: say who joined, once
  const newIds = useNewMembers(load.status === 'ready' ? load.team.members : null);
  const told = useRef(false);
  useEffect(() => {
    if (told.current || load.status !== 'ready' || !newIds.length) return;
    told.current = true;
    const member = load.team.members.find((item) => item.id === newIds[0]);
    if (member) toast({ tone: 'success', title: copy.joined(member.name), action: { label: copy.view, onClick: () => navigate(`/app/staff/${member.id}`) } });
  }, [load, newIds, toast, navigate]);

  async function act(run: () => Promise<unknown>, said: { title: string; description?: string }) {
    setBusy(true);
    try {
      await run();
      toast({ tone: 'success', ...said });
      await fetchTeam();
    } catch (error) {
      toast({ tone: 'error', title: copy.said.failed, description: requestErrorMessage(error) });
    }
    setBusy(false);
  }

  async function copyLink(invite: TeamInvite) {
    if (!invite.link) {
      toast({ tone: 'info', ...copy.said.noLink });
      return;
    }
    try {
      await navigator.clipboard.writeText(invite.link);
      toast({ tone: 'success', ...copy.said.copied });
    } catch {
      toast({ tone: 'error', title: copy.said.failed });
    }
  }

  const onInvite = (action: InviteAction, invite: TeamInvite) => {
    if (action === 'resend') void act(() => teamApi.resendInvite(invite.id), copy.said.resent(invite.name));
    else if (action === 'copy') void copyLink(invite);
    else if (action === 'edit') navigate('/app/team/add', { state: { edit: invite } });
    else void act(() => teamApi.cancelInvite(invite.id), copy.said.cancelled(invite.name));
  };

  if (load.status === 'forbidden') return <Navigate to="/app/locked" replace />;

  const addButton = (
    <Button variant="outline" className={cn(darkButtonClass, 'h-[38px] shrink-0 rounded-[14px] px-3.5 text-[14px] lg:h-11 lg:px-5 lg:text-[15px]')} onClick={() => navigate('/app/team/add')}>
      <img src={add} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
      {copy.add}
    </Button>
  );

  const team = load.status === 'ready' ? load.team : null;
  const staffCount = team?.members.length ?? 0;
  const header = (
    <div className="flex flex-col gap-5">
      <BackLink label={copy.back} onClick={() => navigate('/app/more')} className="lg:hidden" />
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 tabIndex={-1} className="font-head text-[28px] leading-[42px] font-semibold text-[#070b19] outline-none lg:text-[32px] lg:leading-[48px]">
            {copy.title}
          </h1>
          {team && <p className="font-body mt-1 hidden text-[15px] text-[#666666] lg:block">{copy.summary(staffCount, team.invites.length)}</p>}
        </div>
        {addButton}
      </div>
    </div>
  );

  let body = null;
  if (load.status === 'failed') body = <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={() => void fetchTeam()} />;
  else if (load.status !== 'ready' || !showContent) body = showSkeleton ? <ListRowsSkeleton rows={4} withPill={false} /> : null;
  else {
    const { extras } = load;
    const invites = load.team.invites;
    const allExpired = invites.length > 0 && invites.every((invite) => inviteExpired(invite));
    body = (
      <SkeletonReveal className="font-body flex flex-col gap-[22px]">
        {invites.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-[13px] font-medium text-[#666666]">{allExpired && !desktop ? copy.expiredOnly(invites.length) : copy.waiting(invites.length)}</h2>
            <Invites invites={invites} desktop={desktop} busy={busy} defaultPercent={extras.defaultPercent} onAction={onInvite} />
          </section>
        )}
        <section className="flex flex-col gap-3">
          <h2 className="text-[13px] font-medium text-[#666666]">{copy.inTeam(load.team.members.length)}</h2>
          <Members members={load.team.members} extras={extras} desktop={desktop} newIds={newIds} onOpen={(member) => navigate(`/app/staff/${member.id}`)} />
        </section>
        {/* M-31.1 Team settings (29 Dec) */}
        <section className="flex flex-col gap-2.5">
          <h2 className="text-[12px] font-semibold text-[#666666]">{copy.settings}</h2>
          <div className="grid gap-2.5 lg:grid-cols-2 lg:gap-4">
            <SettingRow icon={wallet} title={copy.commission} line={copy.commissionLine(extras.defaultPercent)} onClick={() => navigate('/app/commission')} />
            <SettingRow icon={shield} title={copy.whoSees} line={copy.whoSeesLine} onClick={() => navigate('/app/team/permissions')} />
          </div>
        </section>
        {(desktop || allExpired) && (
          <p className="flex gap-2.5 text-[13px] leading-[18px] text-[#666666] italic">
            <img src={info} alt="" aria-hidden="true" className="mt-px h-4 w-4 shrink-0 opacity-70" />
            {desktop ? copy.noteDesktop : copy.noteExpired}
          </p>
        )}
      </SkeletonReveal>
    );
  }

  return (
    <div className="animate-step flex flex-col gap-[22px] pb-28 lg:pt-2 lg:pb-6">
      {header}
      {body}
    </div>
  );
}

/** members who joined lately and haven't been seen here; marks them seen for next time */
function useNewMembers(members: TeamMember[] | null): string[] {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    if (!members) return;
    const seen = readSeen();
    const cutoff = Date.now() - NEW_DAYS * 86_400_000;
    const fresh = members.filter((member) => member.role === 'staff' && !seen.includes(member.id) && Date.parse(member.joinedAt) > cutoff).map((member) => member.id);
    setIds(fresh);
    try {
      window.localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...seen, ...members.map((member) => member.id)])]));
    } catch {
      // private mode: New shows again next time
    }
  }, [members]);
  return ids;
}

type InviteAction = 'resend' | 'copy' | 'edit' | 'cancel';

const COLS = 'grid-cols-[minmax(0,320fr)_minmax(0,250fr)_140px_90px_minmax(210px,1fr)]';
const avatarBorder = 'border border-[#666666]';

function inviteLine(invite: TeamInvite, desktop: boolean): string {
  const expired = inviteExpired(invite);
  const when = expired && invite.expiresAt ? daysAgo(invite.expiresAt) : daysAgo(invite.sentAt);
  const status = expired ? (desktop ? copy.expiredDesktop(when) : copy.expired(when)) : desktop ? copy.sentDesktop(when) : copy.sent(when);
  // phones show "Link expired yesterday" on its own, the way M-31.8 draws it
  return [desktop || !expired ? invite.title : null, status].filter(Boolean).join(' · ');
}

function Invites({ invites, desktop, busy, defaultPercent, onAction }: { invites: TeamInvite[]; desktop: boolean; busy: boolean; defaultPercent: number | null; onAction: (action: InviteAction, invite: TeamInvite) => void }) {
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const open = invites.find((invite) => invite.id === menuFor) ?? null;

  const trailing = (invite: TeamInvite) =>
    inviteExpired(invite) ? (
      <span className="flex items-center gap-2.5">
        {desktop && <span className="rounded-full bg-[#fdecec] px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#bf2626]">{copy.expiredPill}</span>}
        <Button variant="outline" disabled={busy} className="h-8 shrink-0 rounded-full border-0 bg-[#eeff00] px-3.5 text-[13px] lg:h-8" onClick={() => onAction('resend', invite)}>
          <img src={restart} alt="" aria-hidden="true" className="h-[15px] w-[15px]" />
          {copy.resend}
        </Button>
      </span>
    ) : (
      <span className="flex items-center gap-3">
        <span className="rounded-full bg-[#eeff00] px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#070b19]">{copy.invited}</span>
        <span className="relative">
          <button
            type="button"
            aria-haspopup={desktop ? 'menu' : 'dialog'}
            aria-expanded={menuFor === invite.id}
            aria-label={copy.options(invite.name)}
            onClick={() => setMenuFor(menuFor === invite.id ? null : invite.id)}
            className={cn('flex h-[34px] w-[34px] items-center justify-center rounded-[12px] border transition-colors hover:border-[#070b19] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]', menuFor === invite.id ? 'border-[#070b19]' : 'border-[#e2e4e9]')}
          >
            <img src={dots} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
          </button>
          {desktop && menuFor === invite.id && (
            <PopMenu
              label={copy.options(invite.name)}
              items={[
                { key: 'resend', icon: restart, label: copy.menu.resend },
                { key: 'copy', icon: copyIcon, label: copy.menu.copy },
                { key: 'edit', icon: pen, label: copy.menu.edit },
                { key: 'cancel', icon: trash, label: copy.menu.cancel, danger: true },
              ]}
              onClose={() => setMenuFor(null)}
              onPick={(key) => {
                setMenuFor(null);
                onAction(key, invite);
              }}
            />
          )}
        </span>
      </span>
    );

  return (
    <>
      {desktop ? (
        <div role="table" className="rounded-[24px] bg-white">
          {invites.map((invite, index) => (
            <div key={invite.id} role="row" className={cn('grid h-[73px] items-center gap-4 px-6', COLS, index > 0 && 'border-t border-[#e2e4e9]')}>
              <span role="cell" className="flex min-w-0 items-center gap-3">
                <PersonAvatar person={{ name: invite.name, photoUrl: null }} className={cn('h-10 w-10 text-[14px]', avatarBorder)} />
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-[#070b19]">{invite.name}</span>
                  <span className="mt-0.5 block truncate text-[13px] text-[#666666]">{inviteLine(invite, true)}</span>
                </span>
              </span>
              <span role="cell" className="truncate text-[14px] text-[#070b19]">
                {invite.setup?.serviceNames.join(', ') || '—'}
              </span>
              <span role="cell" className="text-[14px] text-[#070b19]">
                {invite.setup ? daysLine(invite.setup.days) || '—' : '—'}
              </span>
              <span role="cell" className="text-[14px] text-[#070b19]">
                {percentText(invite.setup ? (invite.setup.commission ?? defaultPercent) : null)}
              </span>
              <span role="cell" className="flex justify-end">
                {trailing(invite)}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <ul className="rounded-[24px] bg-white shadow-[0_6px_20px_rgba(0,26,51,0.06)]">
          {invites.map((invite, index) => (
            <li key={invite.id} className={cn('flex items-center gap-3 px-[18px] py-3.5', index > 0 && 'border-t border-[#e2e4e9]')}>
              <PersonAvatar person={{ name: invite.name, photoUrl: null }} className={cn('h-10 w-10 text-[14px]', avatarBorder)} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold text-[#070b19]">{invite.name}</p>
                <p className="mt-[3px] truncate text-[13px] text-[#666666]">{inviteLine(invite, false)}</p>
              </div>
              {trailing(invite)}
            </li>
          ))}
        </ul>
      )}
      {!desktop && open && (
        <InviteSheet
          invite={open}
          onClose={() => setMenuFor(null)}
          onPick={(action) => {
            setMenuFor(null);
            onAction(action, open);
          }}
        />
      )}
    </>
  );
}

const percentText = (value: number | null) => (value === null ? '—' : `${value}%`);

function Members({ members, extras, desktop, newIds, onOpen }: { members: TeamMember[]; extras: Extras; desktop: boolean; newIds: string[]; onOpen: (member: TeamMember) => void }) {
  // the owner first, then staff in the order they joined
  const sorted = [...members].sort((a, b) => Number(b.role === 'owner') - Number(a.role === 'owner'));
  const servicesOf = (member: TeamMember) => (member.role === 'owner' ? copy.allServices : extras.services[member.id]?.join(', ') || (extras.services[member.id] ? copy.noServices : '—'));
  const titleOf = (member: TeamMember) => (member.role === 'owner' ? copy.owner : (member.title ?? copy.staff));
  const nameOf = (member: TeamMember) => (member.role === 'owner' ? copy.you(member.name) : member.name);
  const isNew = (member: TeamMember) => newIds.includes(member.id);

  if (desktop) {
    return (
      <div role="table" className="rounded-[24px] bg-white">
        <div role="row" className={cn('grid h-[43px] items-center gap-4 px-6 text-[12px] font-medium text-[#666666]', COLS)}>
          <span role="columnheader">{copy.columns.person}</span>
          <span role="columnheader">{copy.columns.services}</span>
          <span role="columnheader">{copy.columns.days}</span>
          <span role="columnheader">{copy.columns.commission}</span>
          <span role="columnheader" />
        </div>
        {sorted.map((member) => {
          const owner = member.role === 'owner';
          const days = extras.days[member.id];
          const cells = (
            <>
              <span role="cell" className="flex min-w-0 items-center gap-3">
                <PersonAvatar person={{ name: member.name, photoUrl: null }} className="h-10 w-10 text-[14px]" />
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-[#070b19]">{nameOf(member)}</span>
                  <span className="mt-0.5 block truncate text-[13px] text-[#666666]">{titleOf(member)}</span>
                </span>
              </span>
              <span role="cell" className="truncate text-[14px] text-[#070b19]">
                {servicesOf(member)}
              </span>
              <span role="cell" className="text-[14px] text-[#070b19]">
                {days ? daysLine(days) || '—' : '—'}
              </span>
              <span role="cell" className="text-[14px] text-[#070b19]">
                {owner ? '—' : percentText(extras.commission[member.id] ?? null)}
              </span>
              <span role="cell" className="flex items-center justify-end gap-3">
                {owner ? <span className="rounded-full bg-[#f4f5f7] px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#070b19]">{copy.owner}</span> : null}
                {isNew(member) && <span className="rounded-full bg-[#eeff00] px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#070b19]">{copy.isNew}</span>}
                {!owner && <img src={chevronRight} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />}
              </span>
            </>
          );
          return owner ? (
            <div key={member.id} role="row" className={cn('grid h-[73px] items-center gap-4 border-t border-[#e2e4e9] px-6', COLS)}>
              {cells}
            </div>
          ) : (
            <button
              key={member.id}
              type="button"
              role="row"
              aria-label={copy.open(member.name)}
              onClick={() => onOpen(member)}
              className={cn('grid h-[73px] w-full items-center gap-4 border-t border-[#e2e4e9] px-6 text-left transition-colors last:rounded-b-[24px] hover:bg-[#f9fafb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-inset', COLS)}
            >
              {cells}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <ul className="rounded-[24px] bg-white shadow-[0_6px_20px_rgba(0,26,51,0.06)]">
      {sorted.map((member, index) => {
        const owner = member.role === 'owner';
        const count = extras.services[member.id]?.length;
        const line = owner ? copy.owner : [titleOf(member), count === undefined ? null : copy.services(count)].filter(Boolean).join(' · ');
        const inner = (
          <>
            <PersonAvatar person={{ name: member.name, photoUrl: null }} className="h-10 w-10 text-[14px]" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold text-[#070b19]">{nameOf(member)}</span>
              <span className="mt-[3px] block truncate text-[13px] text-[#666666]">{line}</span>
            </span>
            {owner && <span className="rounded-full bg-[#f4f5f7] px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#070b19]">{copy.owner}</span>}
            {isNew(member) && <span className="rounded-full bg-[#eeff00] px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#070b19]">{copy.isNew}</span>}
            {!owner && <img src={chevronRight} alt="" aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />}
          </>
        );
        return (
          <li key={member.id} className={cn(index > 0 && 'border-t border-[#e2e4e9]')}>
            {owner ? (
              <div className="flex items-center gap-3 px-[18px] py-3.5">{inner}</div>
            ) : (
              <button
                type="button"
                onClick={() => onOpen(member)}
                className="flex w-full items-center gap-3 px-[18px] py-3.5 text-left transition-colors last:rounded-b-[24px] hover:bg-[#f9fafb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-inset"
              >
                {inner}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// M-31.6 on phones: the invite's options as a sheet
function InviteSheet({ invite, onClose, onPick }: { invite: TeamInvite; onClose: () => void; onPick: (action: InviteAction) => void }) {
  const titleId = useId();
  const rows: { key: InviteAction; icon: string; title: string; line: string; danger?: boolean }[] = [
    { key: 'resend', icon: restart, title: copy.menu.resend, line: copy.menu.resendLine },
    { key: 'copy', icon: copyIcon, title: copy.menu.copy, line: copy.menu.copyLine },
    { key: 'edit', icon: pen, title: copy.menu.edit, line: copy.menu.editLine },
    { key: 'cancel', icon: trash, title: copy.menu.cancel, line: copy.menu.cancelLine, danger: true },
  ];
  return (
    <dialog
      {...useDialog(true, onClose)}
      aria-labelledby={titleId}
      className="font-body mx-0 mt-auto mb-0 w-full max-w-none rounded-t-[24px] border-0 bg-white p-0 backdrop:bg-[#070b19]/32 motion-safe:animate-sheet motion-safe:backdrop:animate-backdrop-in"
    >
      <div className="flex flex-col px-3 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <span aria-hidden="true" className="mx-auto mb-3 h-[5px] w-10 rounded-[3px] bg-[#e2e4e9]" />
        <div className="flex items-center gap-3 px-1 pb-3">
          <PersonAvatar person={{ name: invite.name, photoUrl: null }} className={cn('h-10 w-10 text-[14px]', avatarBorder)} />
          <div className="min-w-0">
            <h2 id={titleId} className="truncate text-[15px] font-semibold text-[#070b19]">
              {invite.name}
            </h2>
            <p className="mt-0.5 text-[13px] text-[#666666]">{copy.menu.line(daysAgo(invite.sentAt), daysLeft(invite.expiresAt))}</p>
          </div>
        </div>
        <ul>
          {rows.map((row, index) => (
            <li key={row.key} className={cn(index > 0 && 'border-t border-[#e2e4e9]')}>
              <button type="button" onClick={() => onPick(row.key)} className="flex w-full items-center gap-3.5 rounded-[14px] px-4 py-3.5 text-left transition-colors hover:bg-[#f9fafb] focus-visible:bg-[#f9fafb] focus-visible:outline-none">
                <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px]', row.danger ? 'bg-[#fdecec]' : 'bg-[#f4f5f7]')}>
                  <img src={row.icon} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
                </span>
                <span>
                  <span className={cn('block text-[15px] font-semibold', row.danger ? 'text-[#bf2626]' : 'text-[#070b19]')}>{row.title}</span>
                  <span className="mt-0.5 block text-[13px] text-[#666666]">{row.line}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}

/** a Team settings row: icon, title and line, opens its page */
function SettingRow({ icon, title, line, onClick }: { icon: string; title: string; line: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-[14px] border border-[#e2e4e9] bg-white px-3.5 py-3 text-left transition-colors duration-200 hover:border-[#b2b2b8] focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f3f4f6]">
        <img src={icon} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-[#070b19]">{title}</span>
        <span className="mt-0.5 block text-[12px] text-[#666666]">{line}</span>
      </span>
      <img src={chevronRight} alt="" aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
    </button>
  );
}
