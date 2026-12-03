import type { Availability, AvailabilityChange, TeamPerson } from '@/services/availabilityTypes';

/** what every hours step gets from HoursFlow */
export interface HoursStepProps {
  /** whose hours these are */
  person: TeamPerson;
  availability: Availability;
  /** the signed-in person is staff, so this is their own */
  staff: boolean;
}

/** checks for clashes, then saves or opens the clash screen. throws when it fails */
export type SubmitChange = (change: AvailabilityChange) => Promise<void>;
