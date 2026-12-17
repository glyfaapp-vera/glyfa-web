import { Navigate, useLocation, useNavigate } from 'react-router';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { TextLink } from '@/components/ui/TextLink';
import { removeStaffCopy } from '@/data/removeStaffCopy';
import { useIsDesktop } from '@/lib/useMediaQuery';
import type { Removal } from '@/services/removeStaffApi';
import { formatShortTime } from '../calendar/calendarRules';
import { fullStepClass } from '../hours/HoursParts';
import { TickIllustration } from '../security/SecurityIcons';
import { StepActions } from '../shared/StepActions';
import { outcomeSummary } from './removalRules';
import block from '@/assets/icons/block.svg';
import calendar from '@/assets/icons/calendar.svg';
import check from '@/assets/icons/check.svg';
import refresh from '@/assets/icons/refresh.svg';
import signOut from '@/assets/icons/sign-out.svg';

const copy = removeStaffCopy.removed;

// M-35.7
export function RemovedStep({ memberId }: { memberId: string }) {
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const removal = (useLocation().state as { removal?: Removal } | null)?.removal;
  // a typed URL has nothing to show
  if (!removal?.removedAt) return <Navigate to="/app/team" replace />;

  const { moved, asked, cancelled } = outcomeSummary(removal);
  const lines = [
    { icon: calendar, text: moved },
    { icon: refresh, text: asked },
    { icon: block, text: cancelled },
    { icon: block, text: removal.messagesFailed > 0 ? copy.messagesFailed(removal.messagesFailed) : null },
    { icon: signOut, text: copy.signedOut(removal.phones) },
    { icon: check, text: removal.pastVisits === null ? copy.pastUncounted : (desktop ? copy.past : copy.pastPhone)(removal.pastVisits) },
  ].filter((line) => line.text !== null);
  // nothing to open while the backend doesn't have their visits
  const hasPast = removal.pastVisits !== null;
  const team = () => navigate('/app/team', { replace: true });
  const past = () => navigate(`/app/staff/${memberId}/past-work`);

  return (
    <div className={`${fullStepClass} lg:pt-2`}>
      <BackLink label={copy.back} onClick={team} className="max-lg:hidden lg:mb-[18px]" />
      <div className="flex flex-1 flex-col text-center max-lg:pt-6 lg:flex-none lg:items-center lg:rounded-[20px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-12">
        {/* TODO(design): the illustration is still a placeholder */}
        <TickIllustration className="mb-3.5 h-[140px] lg:h-[120px]" />
        <AuthHeading title={copy.title(removal.name)} description={copy.description(formatShortTime(removal.removedAt))} className="mb-3.5 lg:mb-3.5 lg:[&_h1]:text-[28px] lg:[&>p]:text-[15px]" />
        <ul className="font-body w-full rounded-[16px] bg-[#f4f6fa] px-4 py-1 text-left text-[14px] font-medium leading-[17px] text-[#070b19] lg:flex lg:gap-3 lg:bg-transparent lg:p-0 lg:font-semibold">
          {lines.map(({ icon, text }) => (
            <li key={text} className="flex min-h-10 items-center gap-3 lg:flex-1 lg:flex-col lg:items-start lg:gap-2 lg:rounded-[16px] lg:bg-[#f4f6fa] lg:p-4">
              <img src={icon} alt="" aria-hidden="true" className="h-[18px] w-[18px] lg:h-5 lg:w-5" />
              {text}
            </li>
          ))}
        </ul>
        {desktop ? (
          <div className="mt-3.5 flex gap-2.5">
            {hasPast && (
              <Button variant="outline" className="lg:h-[42px]" onClick={past}>
                <ButtonIcon name="eye" />
                {copy.seePast}
              </Button>
            )}
            <Button variant="outline" className={`${darkButtonClass} lg:h-[42px]`} onClick={team}>
              <ButtonIcon name="arrow-left" />
              {copy.backToTeam}
            </Button>
          </div>
        ) : (
          <StepActions>
            <Button fullWidth onClick={team}>
              <ButtonIcon name="arrow-left" />
              {copy.backToTeam}
            </Button>
            {hasPast && (
              <TextLink onClick={past}>
                <span className="inline-flex items-center gap-2">
                  <ButtonIcon name="eye-link" />
                  {copy.seePast}
                </span>
              </TextLink>
            )}
          </StepActions>
        )}
      </div>
    </div>
  );
}
