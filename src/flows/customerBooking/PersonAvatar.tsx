import { cn } from '@/lib/cn';
import type { Provider } from '@/services/customerBookingTypes';
import { initialsFor } from '../profile/profileRules';

/** their photo, or initials on yellow until they add one */
export function PersonAvatar({ person, className }: { person: Pick<Provider, 'name' | 'photoUrl'>; className: string }) {
  if (person.photoUrl) return <img src={person.photoUrl} alt="" className={cn('shrink-0 rounded-full object-cover', className)} />;
  return (
    <span aria-hidden="true" className={cn('font-body inline-flex shrink-0 items-center justify-center rounded-full bg-[#eeff00] font-semibold text-[#070b19]', className)}>
      {initialsFor(person.name)}
    </span>
  );
}
