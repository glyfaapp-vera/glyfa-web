import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { calendarCopy } from '@/data/calendarCopy';
import { StepActions, stepRootClass } from '../shared/StepActions';
import { TickIllustration } from '../security/SecurityIcons';
import { formatDaySpan } from './calendarRules';
import type { SavedChange } from './HoursFlow';

const copy = calendarCopy.saved;

/** "2 customers asked to rebook", "Ada and Tola" */
function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export function SavedStep({ saved, onBack, onAddMore }: { saved: SavedChange; onBack: () => void; onAddMore: () => void }) {
  const { change, rebookAsked, kept } = saved;
  const daysOff = change.kind === 'days-off';
  const title = daysOff ? copy.daysOffTitle : change.kind === 'weekly' ? copy.hoursTitle : copy.breaksTitle;
  const description = daysOff ? copy.daysOff(formatDaySpan(change.from, change.to)) : change.kind === 'weekly' ? copy.hours : copy.breaks;

  return (
    <div className={`${stepRootClass} text-center lg:mx-auto lg:w-full lg:max-w-[440px] lg:rounded-[20px] lg:border lg:border-[#e4e7ec] lg:p-6`}>
      <TickIllustration />
      <AuthHeading title={title} description={description} />

      {rebookAsked.length > 0 && (
        <Callout tone="success" title={copy.rebookTitle(rebookAsked.length)} className="text-left">
          {copy.rebook(joinNames(rebookAsked))}
        </Callout>
      )}
      {kept > 0 && (
        <Callout tone="notice" title={copy.keptTitle} className="text-left">
          {copy.kept}
        </Callout>
      )}

      <StepActions className="lg:flex-row">
        <Button fullWidth onClick={onBack}>
          {copy.back}
        </Button>
        {daysOff && (
          <Button variant="outline" fullWidth onClick={onAddMore}>
            {copy.addMore}
          </Button>
        )}
      </StepActions>
    </div>
  );
}
