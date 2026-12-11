// Home's bookings and month figures are mock until 'home' is live in backendLive.ts (the
// backend has no bookings yet). the owner's "Finish setting up" list is built from the
// business, services and payout APIs instead. profile and services follow their own
// switches. the payout row reads the real account whenever the real API is in use, even
// before the payout screens go live, so it never claims a mock account was added

import { businessApi } from './businessApi';
import { isLive } from './backendLive';
import type { HomeApi, SetupProgress } from './homeTypes';
import { mockHomeApi, mockHomeControls as mockControlsImpl } from './mock/homeMock';
import { payoutApi } from './payoutApi';
import { realHomeApi } from './real/homeReal';
import { realPayoutApi } from './real/payoutReal';
import { serviceApi } from './serviceApi';

export * from './homeTypes';

const base: HomeApi = isLive('home') ? realHomeApi : mockHomeApi;
// business being live means the real API is in use
const payoutStatus = isLive('business') ? realPayoutApi : payoutApi;

/** null with the real API */
export const mockHomeControls = isLive('home') ? null : mockControlsImpl;

export async function getSetupProgress(): Promise<SetupProgress> {
  const [{ profile }, services, payout] = await Promise.all([
    businessApi.getProfile(),
    serviceApi.listServices(),
    payoutStatus.getPayoutAccount(),
  ]);
  const fields = Object.values(profile);
  return {
    profileDone: fields.filter((value) => value !== null).length,
    profileTotal: fields.length,
    servicesCount: services.length,
    // a missing account comes back with no bank
    payoutAdded: payout.bankName !== '',
  };
}

export const homeApi: HomeApi = {
  async getHome() {
    const home = await base.getHome();
    // the dev panel's "Setup finished" keeps the mock's finished setup, to show the daily Home
    if (home.role !== 'owner' || mockHomeControls?.getSetupFinished()) return home;
    return { ...home, setup: await getSetupProgress() };
  },
};
