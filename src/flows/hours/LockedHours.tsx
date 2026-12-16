import { useNavigate } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { teamHoursCopy } from '@/data/teamHoursCopy';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { Padlock } from '../shared/OwnerOnlyNotice';
import { StepActions } from '../shared/StepActions';
import { fullStepClass } from './HoursParts';

const copy = teamHoursCopy.locked;

// M-34.7: staff who open anyone's hours from a link
export function LockedHours() {
  const navigate = useNavigate();
  const { business } = useAppData();
  const desktop = useIsDesktop();
  return (
    <div className={fullStepClass}>
      <div className="flex flex-1 flex-col text-center lg:items-center lg:rounded-[20px] lg:border lg:border-[#dce2eb] lg:bg-white lg:px-6 lg:py-14">
        <Padlock />
        <AuthHeading title={copy.title(business.ownerName)} description={copy.description} className="mb-0 lg:mb-0 [&_h1]:text-[22px] lg:[&_h1]:text-[26px] lg:[&>p]:text-[15px]" />
        <StepActions>
          <Button variant={desktop ? 'outline' : 'primary'} fullWidth className={desktop ? `${darkButtonClass} lg:h-10 lg:w-auto lg:px-8` : undefined} onClick={() => navigate('/app/my-hours', { replace: true })}>
            <ButtonIcon name="arrow-left" />
            {copy.back}
          </Button>
        </StepActions>
      </div>
    </div>
  );
}
