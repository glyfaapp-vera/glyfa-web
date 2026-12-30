// shapes from staging Swagger at /api/v1/docs (business services).
// the margin is worked out on the screen with the same formula as
// POST /business/services/calculate-margin (commission is a % of price; price less
// materials and commission), so it updates as the owner types without a round trip
//
// TODO(backend): bookings aren't in the API yet, so a price or duration change can't clash
// with any. checkChange reports none until they are

import { dataUrlToBlob, isDataUrl } from '@/lib/photo';
import { businessApi } from '../businessApi';
import { AuthApiError } from '../authTypes';
import { apiRequest } from '../http';
import type { DepositKind, DepositMode, Service, ServiceApi, ServiceChange, ServiceDraft, ServiceSaved, StaffServices } from '../serviceTypes';
import { call } from './authReal';
import { readAllPages, type ApiPage } from './readAllPages';

interface ApiService {
  id: string;
  name: string;
  description?: string | null;
  image?: string | null;
  price: number;
  durationInMinutes: number;
  depositRequirement: 'required' | 'optional' | 'off';
  depositType?: 'fixed_amount' | 'percentage' | null;
  depositAmount?: number | null;
  materialsCost?: number | null;
  staffCommissionPercentage?: number | null;
  bufferAfterServiceInMinutes?: number | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

const MODE_FROM_API: Record<ApiService['depositRequirement'], DepositMode> = { required: 'required', optional: 'optional', off: 'none' };
const MODE_TO_API: Record<DepositMode, ApiService['depositRequirement']> = { required: 'required', optional: 'optional', none: 'off' };
const KIND_TO_API: Record<DepositKind, NonNullable<ApiService['depositType']>> = { percent: 'percentage', fixed: 'fixed_amount' };

export const toService = (service: ApiService): Service => ({
  id: service.id,
  name: service.name,
  price: service.price,
  minutes: service.durationInMinutes,
  depositMode: MODE_FROM_API[service.depositRequirement],
  depositKind: service.depositType === 'fixed_amount' ? 'fixed' : 'percent',
  depositValue: service.depositAmount ?? 0,
  materials: service.materialsCost ?? 0,
  commissionPercent: service.staffCommissionPercentage ?? 0,
  bufferMinutes: service.bufferAfterServiceInMinutes ?? 0,
  // the backend keeps one photo and a description; no category or included list yet
  details: { photos: service.image ? [service.image] : [], category: null, description: service.description ?? '', included: [] },
});

// deposit type and amount only go with a deposit; the API rejects them when it's off
export function toApiDraft(draft: ServiceDraft) {
  const deposit = draft.depositMode === 'none' ? {} : { depositType: KIND_TO_API[draft.depositKind], depositAmount: draft.depositValue };
  return {
    name: draft.name.trim(),
    price: draft.price,
    durationInMinutes: draft.minutes,
    depositRequirement: MODE_TO_API[draft.depositMode],
    ...deposit,
    materialsCost: draft.materials,
    staffCommissionPercentage: draft.commissionPercent,
    bufferAfterServiceInMinutes: draft.bufferMinutes,
    ...(draft.details?.description.trim() ? { description: draft.details.description.trim() } : {}),
  };
}

/** the cover photo: a new one goes up, a removed one comes off, a kept one stays */
async function syncCover(id: string, cover: string | undefined, saved: string | null) {
  if (cover && isDataUrl(cover)) {
    const form = new FormData();
    form.append('image', await dataUrlToBlob(cover), 'cover.jpg');
    return (await apiRequest<ApiService>(`${path(id)}/image`, { method: 'PUT', body: form })).image ?? null;
  }
  if (!cover && saved) {
    await apiRequest<unknown>(`${path(id)}/image`, { method: 'DELETE' });
    return null;
  }
  return saved;
}

// only what changed is sent. a deposit goes as a whole, since its parts depend on each other
export function toApiChange(change: ServiceChange) {
  const deposit =
    change.depositMode === undefined
      ? {}
      : {
          depositRequirement: MODE_TO_API[change.depositMode],
          ...(change.depositMode === 'none' ? {} : { depositType: KIND_TO_API[change.depositKind ?? 'percent'], depositAmount: change.depositValue ?? 0 }),
        };
  return {
    ...(change.price === undefined ? {} : { price: change.price }),
    ...(change.minutes === undefined ? {} : { durationInMinutes: change.minutes }),
    ...(change.materials === undefined ? {} : { materialsCost: change.materials }),
    ...deposit,
  };
}

// only owners edit services (permissions matrix), so the change is theirs
async function savedBy(service: ApiService): Promise<ServiceSaved> {
  const { viewer } = await businessApi.getProfile();
  return { service: toService(service), savedAt: service.updatedAt, actorName: viewer.displayName, actorRole: 'owner' };
}

const path = (id: string) => `/business/services/${encodeURIComponent(id)}`;

// GET and PUT /business/services/staff/{staffMemberId}/services
export interface ApiStaffServices extends ApiPage {
  staffMember: { id: string; name: string; role: 'OWNER' | 'STAFF'; roleInBusiness?: string | null };
  services: {
    serviceId: string;
    name: string;
    price: number;
    durationInMinutes: number;
    archivedAt?: string | null;
    enabled: boolean;
    staffCommissionPercentage: number;
    staffEarnings: number;
    businessKeeps: number;
    upcomingBookings?: {
      bookingId: string;
      startsAt: string;
      endsAt: string;
      /** the end with the service's buffer */
      blockedUntil?: string | null;
      customerName?: string | null;
      customerPhoneNumber: string;
    }[];
  }[];
}

export const toStaffServices = ({ staffMember, services }: ApiStaffServices): StaffServices => ({
  member: {
    id: staffMember.id,
    name: staffMember.name,
    role: staffMember.role === 'OWNER' ? 'owner' : 'staff',
    title: staffMember.roleInBusiness ?? undefined,
  },
  // archived services only come back while this member still has bookings for them; they
  // aren't offered any more, so they stay off the screen and out of the save
  services: services
    .filter((service) => !service.archivedAt)
    .map((service) => ({
      serviceId: service.serviceId,
      name: service.name,
      price: service.price,
      minutes: service.durationInMinutes,
      enabled: service.enabled,
      commissionPercent: service.staffCommissionPercentage,
      staffEarns: service.staffEarnings,
      businessKeeps: service.businessKeeps,
    })),
});

export const staffServicesPath = (memberId: string) => `/business/services/staff/${encodeURIComponent(memberId)}/services`;

export async function readStaffServices(memberId: string): Promise<ApiStaffServices> {
  const { first, all } = await readAllPages<ApiStaffServices, ApiStaffServices['services'][number]>(staffServicesPath(memberId), (page) => page.services);
  return { ...first, services: all };
}

const listOfferings = async (query: Record<string, string> = {}) => (await readAllPages<{ services: ApiService[] } & ApiPage, ApiService>('/business/services', (page) => page.services, query)).all;

const notYet = (what: string) => () => Promise.reject(new AuthApiError('server', `${what} is not available yet`));

export const realServiceApi: ServiceApi = {
  // TODO(backend): how often each was booked, and pauses
  listServices: () => call(async () => (await listOfferings()).map((service) => ({ ...toService(service), upcoming: null, past: null, monthVisits: null, pause: null }))),

  listRetired: () =>
    call(async () =>
      (await listOfferings({ includeArchived: 'true' }))
        .flatMap(({ id, name, price, durationInMinutes, archivedAt }) => (archivedAt ? [{ id, name, price, minutes: durationInMinutes, retiredAt: archivedAt, past: null }] : []))
        .sort((a, b) => b.retiredAt.localeCompare(a.retiredAt)),
    ),

  // TODO(backend): needs bookings
  getEarnings: async () => null,

  // everyone's upcoming bookings for it
  countUpcoming: (id) =>
    call(async () => {
      const { all } = await readAllPages<{ staff: { upcomingBookingCount?: number }[] } & ApiPage, { upcomingBookingCount?: number }>(`${path(id)}/staffs`, (page) => page.staff);
      return all.reduce((sum, person) => sum + (person.upcomingBookingCount ?? 0), 0);
    }),

  // TODO(backend): an archived service can't be changed back, and there's no pause or real delete
  canPause: false,
  canRestore: false,
  canDelete: false,
  pauseService: notYet('Pausing a service'),
  resumeService: notYet('Pausing a service'),
  restoreService: notYet('Restoring a service'),
  deleteService: notYet('Deleting a service'),

  getService: (id) => call(async () => toService(await apiRequest<ApiService>(path(id)))),

  createService: (draft) =>
    call(async () => {
      const created = await apiRequest<ApiService>('/business/services', { method: 'POST', body: toApiDraft(draft) });
      const cover = draft.details?.photos[0];
      return savedBy(cover ? { ...created, image: await syncCover(created.id, cover, null) } : created);
    }),

  // TODO(backend): one photo and a description only. no more photos, category or included list
  detailsSupport: { photos: 1, category: false, included: false },
  listCategories: async () => [],
  saveDetails: (id, details) =>
    call(async () => {
      const current = await apiRequest<ApiService>(path(id));
      const description = details.description.trim();
      const patched = description !== (current.description ?? '') ? await apiRequest<ApiService>(path(id), { method: 'PATCH', body: { description } }) : current;
      const image = await syncCover(id, details.photos[0], current.image ?? null);
      return { photos: image ? [image] : [], category: null, description: patched.description ?? '', included: [] };
    }),

  checkChange: (id) =>
    call(async () => {
      // still confirms the service exists, like the screen expects
      await apiRequest<ApiService>(path(id));
      return { upcoming: 0, overlaps: [] };
    }),

  updateService: (id, change) =>
    call(async () => {
      const service = await apiRequest<ApiService>(path(id), {
        method: 'PATCH',
        body: toApiChange(change),
      });
      return { ...(await savedBy(service)), upcomingKept: 0 };
    }),

  // archived, not deleted: past bookings keep pointing at it. repeating it is safe
  archiveService: (id) =>
    call(async () => {
      await apiRequest<ApiService>(path(id), { method: 'DELETE' });
    }),

  getStaffServices: (memberId) => call(async () => toStaffServices(await readStaffServices(memberId))),

  // the backend wants every active service with on or off, so it reads the current list first.
  // commission is left out so each one keeps its saved value. turning a service off that still
  // has upcoming bookings needs a reassign or ask-to-rebook choice per booking; there's no screen
  // for that yet, so none is sent and the backend refuses (409) rather than us picking for them.
  // 409 too if it's the owner: they always do everything
  setStaffServices: (memberId, serviceIds) =>
    call(async () => {
      const chosen = new Set(serviceIds);
      const { services } = toStaffServices(await readStaffServices(memberId));
      const body = { services: services.map(({ serviceId }) => ({ serviceId, enabled: chosen.has(serviceId) })) };
      return toStaffServices(await apiRequest<ApiStaffServices>(staffServicesPath(memberId), { method: 'PUT', body }));
    }),
};
