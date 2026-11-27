import { writePersistentState } from '@/hooks/usePersistentState';
import type { RecoveryEntry } from '@/types/auth';

export const RECOVERY_DRAFT_KEY = 'glyfa.recovery';

/**
 * Hands over from sign up / sign in to recovery: saves where recovery starts and where
 * to come back to, then returns the address to navigate to.
 */
export function prepareRecovery(entry: RecoveryEntry): string {
  writePersistentState(RECOVERY_DRAFT_KEY, { entry });
  return entry.startAt === 'cant-get-code' ? '/recovery/cant-get-code' : '/recovery/lost-number';
}
