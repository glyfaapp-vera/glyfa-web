// fake business profile backend with delays. off with VITE_USE_MOCK_API=false
//
// starts like a freshly signed-up owner: name and trade set, the rest to do (2 of 5)
// logo: "fail" in the filename fails the upload
// viewer role: owner by default, staff via mockBusinessControls (the "Dev only" buttons on /app)

import { AuthApiError } from '../authTypes';
import type {
  BusinessApi,
  BusinessProfile,
  BusinessRole,
  ProfileChange,
} from '../businessTypes';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const OWNER_NAME = 'Ngozi';
const ROLE_KEY = 'glyfa.mock.role';

function readRole(): BusinessRole {
  try {
    return window.localStorage.getItem(ROLE_KEY) === 'staff' ? 'staff' : 'owner';
  } catch {
    return 'owner';
  }
}

let profile: BusinessProfile = {
  name: "Ngozi's Hair Studio",
  trade: 'Hairdresser',
  location: null,
  hours: null,
  logo: null,
};

const daysAgo = (days: number, hour: number, minute: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

let history: ProfileChange[] = [
  { id: 'h2', summary: 'Trade changed', actorName: OWNER_NAME, actorRole: 'owner', at: daysAgo(18, 16, 5) },
  { id: 'h1', summary: 'Business name set', actorName: OWNER_NAME, actorRole: 'owner', at: daysAgo(18, 16, 2) },
];

const FIELD_LABELS: Record<keyof BusinessProfile, string> = {
  name: 'Business name',
  trade: 'Trade',
  location: 'Location',
  hours: 'Opening hours',
  logo: 'Logo',
};

// one history entry per material change, like the server is expected to do
function describeChanges(before: BusinessProfile, after: BusinessProfile): string[] {
  return (Object.keys(FIELD_LABELS) as (keyof BusinessProfile)[])
    .filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]))
    .map((field) => {
      const label = FIELD_LABELS[field];
      if (field === 'logo') return after.logo?.kind === 'photo' ? (before.logo?.kind === 'photo' ? 'Logo changed' : 'Logo added') : 'Logo removed, initials shown';
      return before[field] === null ? `${label} set` : `${label} changed`;
    });
}

export const mockBusinessControls = {
  setRole(role: BusinessRole) {
    try {
      window.localStorage.setItem(ROLE_KEY, role);
    } catch {
      // ignore
    }
  },
  getRole: readRole,
};

export const mockBusinessApi: BusinessApi = {
  async getProfile() {
    await wait(500);
    const role = readRole();
    return {
      profile: structuredClone(profile),
      viewer: { role, displayName: role === 'owner' ? OWNER_NAME : 'Chioma' },
      ownerName: OWNER_NAME,
      bookingPageUrl: null,
    };
  },

  async saveProfile(next) {
    await wait(700);
    if (readRole() !== 'owner') throw new AuthApiError('forbidden', 'Only the owner can change the profile');
    const savedAt = new Date().toISOString();
    const entries = describeChanges(profile, next).map((summary, index) => ({
      id: `h${Date.now()}_${index}`,
      summary,
      actorName: OWNER_NAME,
      actorRole: 'owner' as const,
      at: savedAt,
    }));
    history = [...entries.reverse(), ...history];
    profile = structuredClone(next);
    return { profile: structuredClone(profile), savedAt, savedBy: { name: OWNER_NAME, role: 'owner' } };
  },

  async uploadLogo(file, onProgress) {
    // about 2 seconds with uneven steps, like a real upload on mobile data.
    // "fail" in the filename stops at about 60% and fails
    const fails = file.name.toLowerCase().includes('fail');
    let sent = 0;
    while (sent < 1) {
      await wait(90);
      sent = Math.min(1, sent + 0.02 + Math.random() * 0.06);
      if (fails && sent > 0.6) throw new AuthApiError('network', 'Upload failed');
      onProgress?.(sent);
    }
    // object URL stands in for the CDN URL the server would return
    return { fileId: `logo_${Math.random().toString(36).slice(2, 10)}`, url: URL.createObjectURL(file) };
  },

  async getProfileHistory() {
    await wait(400);
    return structuredClone(history);
  },
};
