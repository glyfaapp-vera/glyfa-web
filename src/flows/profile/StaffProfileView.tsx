// DESIGN-PENDING: read-only view for staff (Annabelle's decision). M-02 has no screen for it,
// so it reuses the overview's rows without Edit, progress or actions. Needs Tobi's review.

import { AuthFootnote, AuthHeading } from '@/components/auth/AuthHeading';
import { ListRow } from '@/components/ui/ListRow';
import { businessCopy } from '@/data/businessCopy';
import type { BusinessProfile } from '@/services/businessTypes';
import { StepActions, stepRootClass } from '../shared/StepActions';
import { PROFILE_FIELDS, rowValue } from './profileRules';

const copy = businessCopy.staffView;

interface StaffProfileViewProps {
  /** the published profile, staff never see an owner's unsaved draft */
  profile: BusinessProfile;
  ownerName: string;
}

export function StaffProfileView({ profile, ownerName }: StaffProfileViewProps) {
  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description(ownerName)} />

      <ul className="flex flex-col gap-2.5">
        {PROFILE_FIELDS.map((field) => (
          <li key={field}>
            <ListRow
              title={businessCopy.overview.rows[field].title}
              description={rowValue(profile, field) ?? copy.notSet}
            />
          </li>
        ))}
      </ul>

      <StepActions>
        <AuthFootnote>{copy.footnote}</AuthFootnote>
      </StepActions>
    </div>
  );
}
