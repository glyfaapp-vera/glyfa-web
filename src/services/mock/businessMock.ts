// starts with name and trade set. "fail" in a logo filename fails the upload.
// switch to staff with mockBusinessControls

import { bookingUrl } from '@/lib/bookingLink';
import { pageOf } from '@/lib/paging';
import { notifySessionExpired } from '@/session/sessionStore';
import { AuthApiError } from '../authTypes';
import type {
  BusinessApi,
  BusinessProfile,
  BusinessRole,
  ProfileChange,
  Trade,
} from '../businessTypes';

import { mockSlug } from './bookingLinkMock';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** the end of the business's link, as in the design */
export const MOCK_BOOKING_SLUG = 'ngozi-s-hair-studio';
const OWNER_NAME = 'Ngozi';
const ROLE_KEY = 'glyfa.mock.role';

function readRole(): BusinessRole {
  try {
    return window.localStorage.getItem(ROLE_KEY) === 'staff' ? 'staff' : 'owner';
  } catch {
    return 'owner';
  }
}

// copy of staging's GET /services
const TRADES: Trade[] = [
  { id: 'trade-ac', name: 'Air Conditioning Repair', slug: 'air-conditioning-repair', description: 'Installation, servicing, and repair of split and window air-conditioning units.' },
  { id: 'trade-carpentry', name: 'Carpentry & Joinery', slug: 'carpentry-joinery', description: 'Custom furniture, cabinet fitting, door repairs, and general woodwork.' },
  { id: 'trade-electrical', name: 'Electrical Services', slug: 'electrical-services', description: 'Electrical fault finding, wiring, lighting, socket installation, and appliance connections for homes and small businesses.' },
  { id: 'trade-generator', name: 'Generator Repair', slug: 'generator-repair', description: 'Routine servicing and repair of petrol and diesel generators.' },
  { id: 'trade-cleaning', name: 'Home Cleaning', slug: 'home-cleaning', description: 'Routine and deep cleaning for homes, offices, and move-in or move-out spaces.' },
  { id: 'trade-others', name: 'Others', slug: 'others', description: 'Choose this option when your trade or service is not listed, then enter it in the alternate trade field.' },
  { id: 'trade-painting', name: 'Painting & Decorating', slug: 'painting-decorating', description: 'Interior and exterior surface preparation, painting, and finishing.' },
  { id: 'trade-pest', name: 'Pest Control', slug: 'pest-control', description: 'Inspection and treatment for termites, rodents, cockroaches, and other household pests.' },
  { id: 'trade-plumbing', name: 'Plumbing', slug: 'plumbing', description: 'Installation and repair of water pipes, taps, toilets, pumps, and drainage fixtures.' },
  { id: 'trade-solar', name: 'Solar Installation', slug: 'solar-installation', description: 'Residential solar panel, inverter, and battery installation and maintenance.' },
];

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

// enough older changes to fill two pages
let history: ProfileChange[] = [
  { id: 'h14', summary: 'Opening hours changed', actorName: OWNER_NAME, actorRole: 'owner', at: daysAgo(2, 18, 20) },
  { id: 'h13', summary: 'Logo changed', actorName: OWNER_NAME, actorRole: 'owner', at: daysAgo(3, 11, 4) },
  { id: 'h12', summary: 'Location changed', actorName: OWNER_NAME, actorRole: 'owner', at: daysAgo(4, 9, 31) },
  { id: 'h11', summary: 'Opening hours changed', actorName: OWNER_NAME, actorRole: 'owner', at: daysAgo(6, 20, 12) },
  { id: 'h10', summary: 'Business name changed', actorName: OWNER_NAME, actorRole: 'owner', at: daysAgo(7, 8, 47) },
  { id: 'h9', summary: 'Logo changed', actorName: OWNER_NAME, actorRole: 'owner', at: daysAgo(8, 15, 2) },
  { id: 'h8', summary: 'Opening hours changed', actorName: OWNER_NAME, actorRole: 'owner', at: daysAgo(10, 10, 15) },
  { id: 'h7', summary: 'Location changed', actorName: OWNER_NAME, actorRole: 'owner', at: daysAgo(11, 17, 40) },
  { id: 'h6', summary: 'Trade changed', actorName: OWNER_NAME, actorRole: 'owner', at: daysAgo(13, 12, 9) },
  { id: 'h5', summary: 'Logo set', actorName: OWNER_NAME, actorRole: 'owner', at: daysAgo(15, 9, 55) },
  { id: 'h4', summary: 'Opening hours set', actorName: OWNER_NAME, actorRole: 'owner', at: daysAgo(16, 19, 30) },
  { id: 'h3', summary: 'Location set', actorName: OWNER_NAME, actorRole: 'owner', at: daysAgo(17, 14, 22) },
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

// one history entry per changed field
function describeChanges(before: BusinessProfile, after: BusinessProfile): string[] {
  return (Object.keys(FIELD_LABELS) as (keyof BusinessProfile)[])
    .filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]))
    .map((field) => {
      const label = FIELD_LABELS[field];
      if (field === 'logo') return after.logo?.kind === 'photo' ? (before.logo?.kind === 'photo' ? 'Logo changed' : 'Logo added') : 'Logo removed, initials shown';
      return before[field] === null ? `${label} set` : `${label} changed`;
    });
}

const STAFF_REMOVED_KEY = 'glyfa.mock.staffRemoved';

export const mockBusinessControls = {
  setRole(role: BusinessRole) {
    try {
      window.localStorage.setItem(ROLE_KEY, role);
    } catch {
      // ignore
    }
  },
  getRole: readRole,
  /** the next load as staff lands on the signed-out screen (M-35.8), once */
  endStaffSession() {
    try {
      window.localStorage.setItem(STAFF_REMOVED_KEY, '1');
    } catch {
      // ignore
    }
  },
};

function staffWasRemoved(): boolean {
  try {
    if (window.localStorage.getItem(STAFF_REMOVED_KEY) === null) return false;
    window.localStorage.removeItem(STAFF_REMOVED_KEY);
    return true;
  } catch {
    return false;
  }
}

/** what's published, for the customer's side: no sign-in or role */
export const mockPublishedProfile = () => structuredClone(profile);

export const mockBusinessApi: BusinessApi = {
  async listTrades() {
    await wait(300);
    return structuredClone(TRADES);
  },

  async getProfile() {
    await wait(500);
    const role = readRole();
    if (role === 'staff' && staffWasRemoved()) {
      notifySessionExpired({ removedFrom: profile.name ?? 'the business', ownerName: OWNER_NAME });
      throw new AuthApiError('unauthorized', 'Removed from the team');
    }
    return {
      profile: structuredClone(profile),
      viewer: { role, displayName: role === 'owner' ? OWNER_NAME : 'Chioma' },
      ownerName: OWNER_NAME,
      bookingPageUrl: bookingUrl(mockSlug()),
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
    // ~2s in uneven steps. "fail" in the name stops around 60%
    const fails = file.name.toLowerCase().includes('fail');
    let sent = 0;
    while (sent < 1) {
      await wait(90);
      sent = Math.min(1, sent + 0.02 + Math.random() * 0.06);
      if (fails && sent > 0.6) throw new AuthApiError('network', 'Upload failed');
      onProgress?.(sent);
    }
    // stands in for the CDN url
    return { fileId: `logo_${Math.random().toString(36).slice(2, 10)}`, url: URL.createObjectURL(file) };
  },

  async getProfileHistory({ page }) {
    await wait(400);
    return structuredClone(pageOf(history, page));
  },
};
