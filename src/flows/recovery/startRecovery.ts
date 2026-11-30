import { writePersistentState } from '@/hooks/usePersistentState';
import type { RecoveryEntry } from '@/types/auth';

export const RECOVERY_DRAFT_KEY = 'glyfa.recovery';

/** Saves where recovery starts and where to return to; returns the URL to go to. */
export function prepareRecovery(entry: RecoveryEntry): string {
  writePersistentState(RECOVERY_DRAFT_KEY, { entry });
  return entry.startAt === 'cant-get-code' ? '/recovery/cant-get-code' : '/recovery/lost-number';
}
