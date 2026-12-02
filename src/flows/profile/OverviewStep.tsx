import { AuthFootnote, AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ActionRow, Pill } from '@/components/ui/ListRow';
import { TextLink } from '@/components/ui/TextLink';
import { businessCopy } from '@/data/businessCopy';
import type { BusinessProfile } from '@/services/businessTypes';
import { countDone, isFieldDone, PROFILE_FIELDS, summariseHours, type ProfileField } from './profileRules';
import { StepActions, stepRootClass } from '../shared/StepActions';

const copy = businessCopy.overview;

interface OverviewStepProps {
  draft: BusinessProfile;
  /** published profile is complete: rows show Edit instead of Done / To do */
  setupComplete: boolean;
  hasUnsavedChanges: boolean;
  bookingPageUrl: string | null;
  onOpenField: (field: ProfileField) => void;
  onContinueSetup: () => void;
  onReview: () => void;
  onHistory: () => void;
}

function rowValue(draft: BusinessProfile, field: ProfileField): string | null {
  switch (field) {
    case 'name':
      return draft.name;
    case 'trade':
      return draft.trade;
    case 'location':
      return draft.location?.area ?? null;
    case 'hours':
      return draft.hours ? summariseHours(draft.hours) : null;
    case 'logo':
      if (!draft.logo) return null;
      return draft.logo.kind === 'photo' ? copy.rows.logo.photo : copy.rows.logo.initials;
  }
}

export function OverviewStep({
  draft,
  setupComplete,
  hasUnsavedChanges,
  bookingPageUrl,
  onOpenField,
  onContinueSetup,
  onReview,
  onHistory,
}: OverviewStepProps) {
  const done = countDone(draft);
  const draftComplete = done === PROFILE_FIELDS.length;

  return (
    <div className={stepRootClass}>
      <AuthHeading
        title={copy.title}
        description={setupComplete ? copy.completeDescription : copy.setupDescription}
        mobileDescription={setupComplete ? copy.completeDescriptionMobile : undefined}
      />

      {!setupComplete && (
        <p className="font-head mb-3 text-[13px] font-semibold text-[#344054] lg:text-[12px]">
          {copy.progress(done, PROFILE_FIELDS.length)}
        </p>
      )}

      <ul className="flex flex-col gap-2.5">
        {PROFILE_FIELDS.map((field) => {
          const value = rowValue(draft, field);
          const fieldDone = isFieldDone(draft, field);
          return (
            <li key={field}>
              <ActionRow
                title={copy.rows[field].title}
                description={value ?? copy.rows[field].hint}
                onClick={() => onOpenField(field)}
                trailing={
                  setupComplete ? (
                    <Pill>{copy.edit}</Pill>
                  ) : (
                    <Pill tone={fieldDone ? 'success' : 'neutral'}>{fieldDone ? copy.done : copy.toDo}</Pill>
                  )
                }
              />
            </li>
          );
        })}
      </ul>

      {hasUnsavedChanges && draftComplete && (
        <Callout tone="notice" className="mt-5">
          {copy.unsaved}
        </Callout>
      )}

      <StepActions>
        {!draftComplete && (
          <Button fullWidth onClick={onContinueSetup}>
            {copy.continueSetup}
          </Button>
        )}
        {draftComplete && hasUnsavedChanges && (
          <Button fullWidth onClick={onReview}>
            {copy.reviewAndSave}
          </Button>
        )}
        {setupComplete && !hasUnsavedChanges && bookingPageUrl && (
          <Button variant="outline" fullWidth onClick={() => window.open(bookingPageUrl, '_blank', 'noopener')}>
            {copy.viewBookingPage}
          </Button>
        )}
        {setupComplete && (
          <TextLink onClick={onHistory} className="mt-1">
            {copy.seeHistory}
          </TextLink>
        )}
        {!setupComplete && <AuthFootnote>{copy.footnote}</AuthFootnote>}
      </StepActions>
    </div>
  );
}
