// X-04: a backup owner, and their request to take over (/business/backup-owner, /business/takeovers).
// the owner picks one; if the owner can't be reached the backup owner asks with proof, the owner has
// 7 days to stop it, then glyfa checks the proof

export interface BackupOwner {
  /** a team member, or null when picked by phone number */
  memberId: string | null;
  name: string;
  phone: string;
  /** asked, then accepted on their phone */
  status: 'invited' | 'accepted';
  /** ISO 8601 */
  acceptedAt: string | null;
}

export interface BackupCandidate {
  memberId: string;
  name: string;
  title: string | null;
  /** ISO 8601 */
  joinedAt: string;
}

export type TakeoverReason = 'unreachable' | 'left' | 'other';

export interface TakeoverRequest {
  id: string;
  byName: string;
  reason: TakeoverReason;
  details: string;
  proofCount: number;
  /** ISO 8601 */
  sentAt: string;
  /** the owner can stop it until then */
  stopBy: string;
  /** waiting on the owner, then glyfa checks, then approved. stopped by the owner */
  status: 'waiting' | 'reviewing' | 'approved' | 'stopped';
  approvedAt: string | null;
}

/** what a staff member sees: are they the backup owner, and what came of their request */
export interface MyBackupRole {
  isBackup: boolean;
  ownerName: string;
  businessName: string;
  request: TakeoverRequest | null;
}

export type BackupChoice = { memberId: string } | { phone: string };

/** what the backend can do yet. the screens hide the rest */
export interface BackupOwnerSupport {
  /** take the backup owner away */
  remove: boolean;
  /** let a request go to glyfa before the 7 days are up */
  allow: boolean;
  /** pick someone off the team by phone number */
  byPhone: boolean;
  /** proof files on one request */
  proofFiles: number;
}

export interface BackupOwnerApi {
  support: BackupOwnerSupport;
  /** owner only */
  getBackupOwner(): Promise<BackupOwner | null>;
  listCandidates(): Promise<BackupCandidate[]>;
  chooseBackupOwner(choice: BackupChoice): Promise<BackupOwner>;
  removeBackupOwner(): Promise<void>;
  /** a request the owner still can stop, for Home */
  getPendingTakeover(): Promise<TakeoverRequest | null>;
  stopTakeover(id: string): Promise<void>;
  allowTakeover(id: string): Promise<void>;
  /** staff */
  getMyBackupRole(): Promise<MyBackupRole>;
  requestTakeover(input: { reason: TakeoverReason; details: string; proof: File[] }): Promise<TakeoverRequest>;
}

export const STOP_DAYS = 7;
