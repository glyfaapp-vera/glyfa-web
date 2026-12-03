import type { Availability, AvailabilityChange, TeamPerson } from '@/services/availabilityTypes';

export interface HoursStepProps {
  /** whose hours these are */
  person: TeamPerson;
  availability: Availability;
  /** staff editing their own hours */
  staff: boolean;
}

/** saves, or opens the clash screen if bookings clash. throws on failure */
export type SubmitChange = (change: AvailabilityChange) => Promise<void>;
