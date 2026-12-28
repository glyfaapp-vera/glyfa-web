// inviting a number ending 0000 fails; a number already in the team is refused (M-31.7).
// Tunde's invite is waiting and Emeka's ran out yesterday (M-31.1, 31.8). staff get forbidden on owner-only calls.
// /join/demo opens Chioma's invite (her number is 0803 111 2233, the code is 1234)

import { pageOf } from '@/lib/paging';
import { AuthApiError } from '../authTypes';
import type { HomeBooking } from '../homeTypes';
import type { PermissionChange, StaffDevice, StaffInvite, Team, TeamApi, TeamInvite } from '../teamTypes';
import { mockCheckCode, mockFakeSession, mockSent } from './authMock';
import { mockBusinessApi, mockBusinessControls } from './businessMock';
import { withMarks } from './visitStore';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const PHONES_KEY = 'glyfa.mock.showPhonesToStaff';

const daysAgo = (days: number, hour = 9, minute = 0) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

const INVITE_DAYS = 7;
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
/** the app's own join page, like the real link */
const inviteLink = (id: string) => `${globalThis.location?.origin ?? ''}${import.meta.env.BASE_URL.replace(/\/$/, '')}/join/${id}`;

const at = (daysFromToday: number, hour: number, minute = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

let team: Team = {
  members: [
    { id: 'm1', name: 'Ngozi', phone: '+2348030000101', role: 'owner', joinedAt: daysAgo(40) },
    { id: 'm2', name: 'Chioma', phone: '+2348031112233', role: 'staff', title: 'Stylist', joinedAt: daysAgo(12) },
    { id: 'm3', name: 'Blessing', phone: '+2348054447788', role: 'staff', title: 'Stylist', joinedAt: daysAgo(12) },
  ],
  invites: [
    {
      id: 'i-tunde',
      name: 'Tunde Bello',
      phone: '+2348035554412',
      title: 'Barber',
      sentAt: daysAgo(2),
      expiresAt: inDays(5),
      link: inviteLink('i-tunde'),
      setup: { serviceIds: ['s4'], serviceNames: ['Wash and style'], days: ['tue', 'wed', 'thu', 'fri', 'sat'], start: '09:00', end: '18:00', commission: null },
    },
    {
      id: 'i-emeka',
      name: 'Emeka Obi',
      phone: '+2348092223344',
      title: 'Stylist',
      sentAt: daysAgo(8),
      expiresAt: daysAgo(1),
      link: inviteLink('i-emeka'),
      setup: { serviceIds: ['s1'], serviceNames: ['Braids'], days: ['mon', 'tue', 'wed', 'thu', 'fri'], start: '09:00', end: '18:00', commission: null },
    },
  ],
  plan: { name: 'Team', staffLimit: 5 },
};

// enough older changes to fill two pages
let changes: PermissionChange[] = [
  { id: 'p14', summary: 'Phone numbers turned off for Blessing', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(1, 17, 5) },
  { id: 'p13', summary: 'Phone numbers turned on for Blessing', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(2, 9, 12) },
  { id: 'p12', summary: 'Phone numbers turned off for Chioma', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(3, 14, 30) },
  { id: 'p11', summary: 'Phone numbers turned on for Chioma', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(4, 10, 2) },
  { id: 'p10', summary: 'Phone numbers turned off', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(5, 18, 44) },
  { id: 'p9', summary: 'Phone numbers turned on', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(6, 8, 21) },
  { id: 'p8', summary: 'Kemi removed from the team', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(7, 12, 0) },
  { id: 'p7', summary: 'Kemi joined the team', actorName: 'Kemi', actorRole: 'staff', at: daysAgo(8, 15, 37) },
  { id: 'p6', summary: 'Kemi added as staff', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(8, 15, 10) },
  { id: 'p5', summary: 'Blessing joined the team', actorName: 'Blessing', actorRole: 'staff', at: daysAgo(11, 19, 3) },
  { id: 'p4', summary: 'Chioma joined the team', actorName: 'Chioma', actorRole: 'staff', at: daysAgo(11, 16, 48) },
  { id: 'p3', summary: 'Phone numbers turned off', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(11, 9, 40) },
  { id: 'p2', summary: 'Blessing added as staff', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(12, 9, 14) },
  { id: 'p1', summary: 'Chioma added as staff', actorName: 'Ngozi', actorRole: 'owner', at: daysAgo(12, 9, 10) },
];

/** staff bookings, shared with the bookings mock */
export const MOCK_STAFF_BOOKINGS: Record<string, HomeBooking[]> = {
  // enough for two pages on staff Home
  m2: [
    { id: 'b1', startsAt: at(0, 10), service: 'Braids', customerFirstName: 'Ada', status: 'confirmed' },
    { id: 'b3', startsAt: at(1, 11), service: 'Relaxer and trim', customerFirstName: 'Funke', status: 'confirmed' },
    { id: 'b5', startsAt: at(3, 9), service: 'Wash and style', customerFirstName: 'Halima', status: 'confirmed' },
    { id: 'b6', startsAt: at(4, 12), service: 'Braids', customerFirstName: 'Tolu', status: 'pending' },
    { id: 'b7', startsAt: at(5, 10), service: 'Wig install', customerFirstName: 'Ngozi', status: 'confirmed' },
    { id: 'b8', startsAt: at(6, 15), service: 'Relaxer and trim', customerFirstName: 'Aisha', status: 'confirmed' },
    { id: 'b9', startsAt: at(8, 11), service: 'Braids', customerFirstName: 'Bimpe', status: 'pending' },
    { id: 'b10', startsAt: at(9, 9), service: 'Wash and style', customerFirstName: 'Kemi', status: 'confirmed' },
    { id: 'b11', startsAt: at(10, 13), service: 'Wig install', customerFirstName: 'Ifeoma', status: 'confirmed' },
    { id: 'b12', startsAt: at(11, 10), service: 'Braids', customerFirstName: 'Zainab', status: 'confirmed' },
    { id: 'b13', startsAt: at(12, 14), service: 'Relaxer and trim', customerFirstName: 'Yetunde', status: 'pending' },
    { id: 'b14', startsAt: at(13, 11), service: 'Wash and style', customerFirstName: 'Amaka', status: 'confirmed' },
  ],
  m3: [{ id: 'b2', startsAt: at(0, 13, 30), service: 'Wig install', customerFirstName: 'Funke', status: 'confirmed' }],
};

/** the invite /join/demo opens */
export const MOCK_INVITE_ID = 'demo';

/** the phones each staff member signed in on, newest first */
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const staffDevices: Record<string, StaffDevice[]> = {
  m2: [
    { id: 'd2', deviceName: 'iPhone 12', status: 'active', at: minutesAgo(40), faceIdOn: true },
    { id: 'd1', deviceName: 'Samsung Galaxy A14', status: 'signed-out', at: minutesAgo(40), faceIdOn: false, movedTo: 'iPhone 12' },
  ],
  m3: [{ id: 'd3', deviceName: 'Tecno Spark 10', status: 'active', at: daysAgo(2, 8, 5), faceIdOn: false }],
};

/** the team's people, for other mocks (services per staff) */
export const mockTeam = (): Team => team;
export const mockTeamMembers = () => structuredClone(team.members);

/** how many phones they're signed in on */
export const mockPhonesSignedIn = (memberId: string) => (staffDevices[memberId] ?? []).filter((device) => device.status === 'active').length;

/** staff are always signed in as Chioma */
export const MOCK_SIGNED_IN_STAFF_ID = 'm2';

export function mockShowPhonesToStaff(): boolean {
  try {
    return window.localStorage.getItem(PHONES_KEY) === 'true';
  } catch {
    return false;
  }
}

function ownerOnly() {
  if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner can do this');
}

function record(summary: string): PermissionChange {
  const change = { id: `p${Date.now()}`, summary, actorName: 'Ngozi', actorRole: 'owner' as const, at: new Date().toISOString() };
  changes = [change, ...changes];
  return change;
}

/** takes them off the team. comes back on reload, like the rest of the mock */
export function dropMockMember(memberId: string): string {
  const member = team.members.find((item) => item.id === memberId && item.role === 'staff');
  const removedAt = new Date().toISOString();
  if (!member) return removedAt;
  team = { ...team, members: team.members.filter((item) => item !== member) };
  staffDevices[memberId] = (staffDevices[memberId] ?? []).map((device) => (device.status === 'active' ? { ...device, status: 'signed-out', at: removedAt, movedTo: undefined } : device));
  record(`${member.name} removed from the team`);
  if (memberId === MOCK_SIGNED_IN_STAFF_ID) mockBusinessControls.endStaffSession();
  return removedAt;
}

export const mockTeamApi: TeamApi = {
  async getTeam() {
    await wait(450);
    ownerOnly();
    return structuredClone(team);
  },

  async inviteStaff({ name, phone, title, setup }) {
    await wait(700);
    ownerOnly();
    if (phone.endsWith('0000')) throw new AuthApiError('send-failed', 'Could not send the invite');
    if (team.members.some((member) => member.phone === phone)) throw new AuthApiError('already-registered', 'This number is already in your team');
    // the same number again resends, like the backend
    const existing = team.invites.find((item) => item.phone === phone);
    const id = existing?.id ?? `i${Date.now()}`;
    const invite: TeamInvite = { id, name, phone, title: title || undefined, sentAt: new Date().toISOString(), expiresAt: inDays(INVITE_DAYS), link: inviteLink(id), setup: setup ?? existing?.setup ?? null };
    team = { ...team, invites: existing ? team.invites.map((item) => (item.id === id ? invite : item)) : [...team.invites, invite] };
    record(`${name} invited as staff`);
    return structuredClone(invite);
  },

  async resendInvite(inviteId) {
    await wait(500);
    ownerOnly();
    const sentAt = new Date().toISOString();
    // a resend starts the 7 days again
    team = { ...team, invites: team.invites.map((invite) => (invite.id === inviteId ? { ...invite, sentAt, expiresAt: inDays(INVITE_DAYS) } : invite)) };
    const invite = team.invites.find((item) => item.id === inviteId);
    if (!invite) throw new AuthApiError('server', 'Invite not found');
    return structuredClone(invite);
  },

  async cancelInvite(inviteId) {
    await wait(450);
    ownerOnly();
    team = { ...team, invites: team.invites.filter((invite) => invite.id !== inviteId) };
  },

  async getPermissions() {
    await wait(350);
    ownerOnly();
    return { showPhonesToStaff: mockShowPhonesToStaff() };
  },

  async setShowPhonesToStaff(on) {
    await wait(500);
    ownerOnly();
    try {
      window.localStorage.setItem(PHONES_KEY, String(on));
    } catch {
      // ignore
    }
    return record(on ? 'Phone numbers turned on' : 'Phone numbers turned off');
  },

  async getPermissionChanges({ page }) {
    await wait(400);
    ownerOnly();
    return structuredClone(pageOf(changes, page));
  },

  async getInvite(invitationId) {
    await wait(400);
    if (invitationId !== MOCK_INVITE_ID) throw new AuthApiError('not-found', 'Invite not found');
    const { profile } = await mockBusinessApi.getProfile();
    const member = team.members.find((item) => item.id === MOCK_SIGNED_IN_STAFF_ID)!;
    const invite: StaffInvite = {
      invitationId,
      businessName: profile.name ?? 'the business',
      ownerName: 'Ngozi',
      staffName: member.name,
      title: member.title,
    };
    return invite;
  },

  async sendJoinCode({ invitationId, phone, channel = 'whatsapp' }) {
    await wait(500);
    const member = team.members.find((item) => item.id === MOCK_SIGNED_IN_STAFF_ID)!;
    if (invitationId !== MOCK_INVITE_ID || phone !== member.phone) throw new AuthApiError('not-found', 'This number is not on a team');
    return mockSent(channel);
  },

  async joinWithCode({ invitationId, phone, code }) {
    await wait(500);
    if (invitationId !== MOCK_INVITE_ID) throw new AuthApiError('not-found', 'Invite not found');
    const result = mockCheckCode(phone, code);
    if (result !== 'ok') return result;
    const member = team.members.find((item) => item.id === MOCK_SIGNED_IN_STAFF_ID)!;
    mockBusinessControls.setRole('staff');
    return { status: 'verified', value: { session: mockFakeSession(member.name), summary: { displayName: member.name, previousSignIn: null } } };
  },

  async getStaffSignIn(memberId) {
    await wait(350);
    ownerOnly();
    const member = team.members.find((item) => item.id === memberId && item.role === 'staff');
    if (!member) throw new AuthApiError('not-found', 'Staff member not found');
    return structuredClone({ member, devices: staffDevices[memberId] ?? [] });
  },

  async signStaffOut(memberId) {
    await wait(500);
    ownerOnly();
    const member = team.members.find((item) => item.id === memberId && item.role === 'staff');
    if (!member) throw new AuthApiError('not-found', 'Staff member not found');
    const now = new Date().toISOString();
    staffDevices[memberId] = (staffDevices[memberId] ?? []).map((device) =>
      device.status === 'active' ? { ...device, status: 'signed-out', at: now, movedTo: undefined } : device,
    );
    return structuredClone({ member, devices: staffDevices[memberId] });
  },

  async getStaffPreview(memberId) {
    await wait(400);
    ownerOnly();
    const member = team.members.find((item) => item.id === memberId);
    if (!member) throw new AuthApiError('server', 'Staff member not found');
    return { name: member.name, bookings: structuredClone((MOCK_STAFF_BOOKINGS[memberId] ?? []).map(withMarks)) };
  },

  async getMyProfile() {
    await wait(300);
    const { profile } = await mockBusinessApi.getProfile();
    const staff = mockBusinessControls.getRole() === 'staff';
    const me = team.members.find((member) => member.id === (staff ? MOCK_SIGNED_IN_STAFF_ID : 'm1'))!;
    const today = new Date().toDateString();
    const bookingsToday = (MOCK_STAFF_BOOKINGS[me.id] ?? []).filter((item) => new Date(item.startsAt).toDateString() === today).length;
    // imported here: the services mock reads the team from this file
    const { mockServicesOf } = await import('./serviceMock');
    return {
      name: me.name,
      role: me.role,
      title: me.title,
      phone: me.phone,
      businessName: profile.name ?? '',
      // names only: prices and pay stay with the owner
      services: mockServicesOf(me.id).map((service) => service.name),
      bookingsToday,
    };
  },

  // code 1234 accepts, like the other mock codes
  async acceptInvite({ code }) {
    await wait(500);
    return code === '1234' ? { status: 'verified', value: undefined } : { status: 'wrong', attemptsRemaining: 4 };
  },
};
