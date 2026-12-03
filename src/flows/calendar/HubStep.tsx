import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ActionRow, ListRow } from '@/components/ui/ListRow';
import { TextLink } from '@/components/ui/TextLink';
import { calendarCopy } from '@/data/calendarCopy';
import { dateKey } from '@/lib/availability';
import type { TeamPerson } from '@/services/availabilityTypes';
import { StepActions } from '../shared/StepActions';
import { ChipGroup } from '../services/ChipGroup';
import { summarizeBreaks, summarizeDaysOff, summarizeWeekly } from './calendarRules';
import type { HoursStepProps } from './stepProps';

const copy = calendarCopy.hub;
const staffCopy = calendarCopy.staffHub;

interface HubStepProps extends HoursStepProps {
  people: TeamPerson[];
  ownerName: string;
  onBack: () => void;
  onWho: (memberId: string) => void;
  onOpen: (step: 'weekly' | 'breaks' | 'daysOff' | 'preview') => void;
}

/** owner: "Hours and days off" for anyone on the team. staff: "Your hours" */
export function HubStep({ person, availability, staff, people, ownerName, onBack, onWho, onOpen }: HubStepProps) {
  const today = dateKey(new Date());
  const weekly = summarizeWeekly(availability.weekly);
  const breaks = summarizeBreaks(availability.breaks, availability.weekly);
  const daysOff = summarizeDaysOff(availability.daysOff, today);

  if (staff) {
    return (
      <>
        <BackLink label={copy.back} onClick={onBack} />
        <AuthHeading title={staffCopy.title} description={`${person.name}. ${staffCopy.description(ownerName)}`} />
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start lg:gap-5">
          {/* design: on desktop "Add days off" sits inside this card; on phones it comes after the note */}
          <div className="lg:rounded-[20px] lg:border lg:border-[#e4e7ec] lg:p-4">
            <ul className="flex flex-col gap-2.5">
              <li>
                {/* the owner sets weekly hours, so it's shown but can't be opened */}
                <ListRow title={copy.weekly} description={`${weekly} · ${staffCopy.setByOwner}`} className="border-[#1d2939]/70 bg-[#fefde8]" />
              </li>
              <li>
                <ActionRow title={copy.breaks} description={breaks} onClick={() => onOpen('breaks')} trailing={<Chevron />} />
              </li>
              <li>
                <ActionRow title={copy.daysOff} description={daysOff} onClick={() => onOpen('daysOff')} trailing={<Chevron />} />
              </li>
            </ul>
            <Button className="mt-6 hidden min-w-[200px] lg:inline-flex" onClick={() => onOpen('daysOff')}>
              {staffCopy.addDaysOff}
            </Button>
          </div>
          <Callout tone="notice" title={staffCopy.canChangeTitle} className="mt-4 lg:mt-0">
            {staffCopy.canChange(ownerName)}
          </Callout>
        </div>
        <StepActions className="lg:hidden">
          <Button fullWidth onClick={() => onOpen('daysOff')}>
            {staffCopy.addDaysOff}
          </Button>
        </StepActions>
      </>
    );
  }

  return (
    <>
      <BackLink label={copy.back} onClick={onBack} />
      <AuthHeading title={copy.title} description={copy.description} />
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start lg:gap-5">
        <div className="lg:rounded-[20px] lg:border lg:border-[#e4e7ec] lg:p-4">
          {people.length > 1 && (
            <ChipGroup
              label={copy.whose}
              options={people.map((item) => item.id)}
              value={person.id}
              onChange={onWho}
              format={(id) => people.find((item) => item.id === id)?.name ?? ''}
              className="mb-4"
            />
          )}
          <ul className="flex flex-col gap-2.5">
            <li>
              <ActionRow title={copy.weekly} description={weekly} onClick={() => onOpen('weekly')} trailing={<Chevron />} />
            </li>
            <li>
              <ActionRow title={copy.breaks} description={breaks} onClick={() => onOpen('breaks')} trailing={<Chevron />} />
            </li>
            <li>
              <ActionRow title={copy.daysOff} description={daysOff} onClick={() => onOpen('daysOff')} trailing={<Chevron />} />
            </li>
          </ul>
        </div>

        <div className="mt-4 flex flex-col gap-4 lg:mt-0 lg:gap-3">
          <Callout tone="info" title={copy.neverOfferedTitle}>
            {copy.neverOffered}
          </Callout>
          <TextLink onClick={() => onOpen('preview')} className="lg:hidden">
            {copy.preview}
          </TextLink>
          <Button variant="outline" fullWidth className="hidden lg:inline-flex" onClick={() => onOpen('preview')}>
            {copy.preview}
          </Button>
        </div>
      </div>
    </>
  );
}

function Chevron() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-[#98a2b3]">
      <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
