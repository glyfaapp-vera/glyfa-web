// one backup owner and one request, kept on this device. the chosen person accepts straight away
// here; the real one waits for them

import { AuthApiError } from '../authTypes';
import { STOP_DAYS, type BackupOwner, type BackupOwnerApi, type TakeoverRequest } from '../backupOwnerTypes';
import { mockBusinessControls } from './businessMock';
import { mockTeamApi } from './teamMock';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const KEY = 'glyfa.mock.backupOwner';
const STAFF_ID = 'm2';
const STAFF_NAME = 'Chioma';
const OWNER_NAME = 'Ngozi';
const BUSINESS = 'Ngozi’s Hair Studio';

interface Stored {
  owner: BackupOwner | null;
  request: TakeoverRequest | null;
}

function read(): Stored {
  try {
    return { owner: null, request: null, ...(JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as Partial<Stored>) };
  } catch {
    return { owner: null, request: null };
  }
}
const write = (next: Stored) => window.localStorage.setItem(KEY, JSON.stringify(next));

/** past the 7 days, it's glyfa's to check */
function current(request: TakeoverRequest | null): TakeoverRequest | null {
  if (request?.status === 'waiting' && Date.now() > Date.parse(request.stopBy)) return { ...request, status: 'reviewing' };
  return request;
}

const staff = () => mockBusinessControls.getRole() === 'staff';
function ownerOnly() {
  if (staff()) throw new AuthApiError('forbidden', 'Only the owner can do this');
}

export const mockBackupOwnerApi: BackupOwnerApi = {
  support: { remove: true, allow: true, byPhone: true, proofFiles: 5 },

  async getBackupOwner() {
    await wait(300);
    ownerOnly();
    return read().owner;
  },

  async listCandidates() {
    ownerOnly();
    const team = await mockTeamApi.getTeam();
    return team.members.filter((member) => member.role === 'staff').map((member) => ({ memberId: member.id, name: member.name, title: member.title ?? null, joinedAt: member.joinedAt }));
  },

  async chooseBackupOwner(choice) {
    await wait(600);
    ownerOnly();
    let owner: BackupOwner;
    if ('memberId' in choice) {
      const member = (await mockTeamApi.getTeam()).members.find((item) => item.id === choice.memberId && item.role === 'staff');
      if (!member) throw new AuthApiError('not-found', 'They are not on your team anymore');
      owner = { memberId: member.id, name: member.name, phone: member.phone, status: 'accepted', acceptedAt: new Date().toISOString() };
    } else {
      owner = { memberId: null, name: choice.phone, phone: choice.phone, status: 'invited', acceptedAt: null };
    }
    write({ ...read(), owner });
    return owner;
  },

  async removeBackupOwner() {
    await wait(400);
    ownerOnly();
    write({ owner: null, request: null });
  },

  async getPendingTakeover() {
    await wait(250);
    if (staff()) return null;
    const request = current(read().request);
    return request?.status === 'waiting' ? request : null;
  },

  async stopTakeover(id) {
    await wait(500);
    ownerOnly();
    const stored = read();
    if (stored.request?.id !== id) throw new AuthApiError('not-found', 'That request is not there anymore');
    write({ ...stored, request: { ...stored.request, status: 'stopped' } });
  },

  async allowTakeover(id) {
    await wait(500);
    ownerOnly();
    const stored = read();
    if (stored.request?.id !== id) throw new AuthApiError('not-found', 'That request is not there anymore');
    write({ ...stored, request: { ...stored.request, status: 'reviewing' } });
  },

  async getMyBackupRole() {
    await wait(300);
    const stored = read();
    return { isBackup: staff() && stored.owner?.memberId === STAFF_ID && stored.owner.status === 'accepted', ownerName: OWNER_NAME, businessName: BUSINESS, request: staff() ? current(stored.request) : null };
  },

  async requestTakeover({ reason, details, proof }) {
    await wait(800);
    const stored = read();
    if (!staff() || stored.owner?.memberId !== STAFF_ID) throw new AuthApiError('forbidden', 'Only the backup owner can ask');
    const now = Date.now();
    const request: TakeoverRequest = { id: `t${now}`, byName: STAFF_NAME, reason, details: details.trim(), proofCount: proof.length, sentAt: new Date(now).toISOString(), stopBy: new Date(now + STOP_DAYS * 86_400_000).toISOString(), status: 'waiting', approvedAt: null };
    write({ ...stored, request });
    return request;
  },
};
