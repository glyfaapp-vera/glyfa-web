// shapes from staging Swagger at /api/v1/docs (business services).
// the margin is worked out on the screen with the same formula as
// POST /business/services/calculate-margin (commission is a % of price; price less
// materials and commission), so it updates as the owner types without a round trip
//
// TODO(backend): bookings aren't in the API yet, so a price or duration change can't clash
// with any. checkChange reports none until they are

import { businessApi } from '../businessApi';
import { apiRequest } from '../http';
import type { DepositKind, DepositMode, Service, ServiceApi, ServiceDraft, ServiceSaved, StaffServices } from '../serviceTypes';
import { call } from './authReal';

interface ApiService {
  id: string;
  name: string;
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
  };
}

// only owners edit services (permissions matrix), so the change is theirs
async function savedBy(service: ApiService): Promise<ServiceSaved> {
  const { viewer } = await businessApi.getProfile();
  return { service: toService(service), savedAt: service.updatedAt, actorName: viewer.displayName, actorRole: 'owner' };
}

const path = (id: string) => `/business/services/${encodeURIComponent(id)}`;

// GET and PUT /business/services/staff/{staffMemberId}/services
interface ApiStaffServices {
  staffMember: { id: string; name: string; role: 'OWNER' | 'STAFF'; roleInBusiness?: string | null };
  services: {
    serviceId: string;
    name: string;
    price: number;
    durationInMinutes: number;
    enabled: boolean;
    staffCommissionPercentage: number;
    staffEarnings: number;
    businessKeeps: number;
  }[];
}

export const toStaffServices = ({ staffMember, services }: ApiStaffServices): StaffServices => ({
  member: {
    id: staffMember.id,
    name: staffMember.name,
    role: staffMember.role === 'OWNER' ? 'owner' : 'staff',
    title: staffMember.roleInBusiness ?? undefined,
  },
  services: services.map((service) => ({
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

const staffServicesPath = (memberId: string) => `/business/services/staff/${encodeURIComponent(memberId)}/services`;

export const realServiceApi: ServiceApi = {
  listServices: () => call(async () => (await apiRequest<ApiService[]>('/business/services')).map(toService)),

  createService: (draft) =>
    call(async () => savedBy(await apiRequest<ApiService>('/business/services', { method: 'POST', body: toApiDraft(draft) }))),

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
        body: { price: change.price, durationInMinutes: change.minutes },
      });
      return { ...(await savedBy(service)), upcomingKept: 0 };
    }),

  // archived, not deleted: past bookings keep pointing at it. repeating it is safe
  archiveService: (id) =>
    call(async () => {
      await apiRequest<ApiService>(path(id), { method: 'DELETE' });
    }),

  getStaffServices: (memberId) => call(async () => toStaffServices(await apiRequest<ApiStaffServices>(staffServicesPath(memberId)))),

  // 409 if it's the owner: they always do everything
  setStaffServices: (memberId, serviceIds) =>
    call(async () =>
      toStaffServices(await apiRequest<ApiStaffServices>(staffServicesPath(memberId), { method: 'PUT', body: { serviceIds } })),
    ),
};
