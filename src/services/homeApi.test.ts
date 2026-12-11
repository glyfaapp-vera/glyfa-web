import { beforeEach, describe, expect, it, vi } from 'vitest';

const getProfile = vi.fn();
const listServices = vi.fn();
const getPayoutAccount = vi.fn();
vi.mock('./businessApi', () => ({ businessApi: { getProfile: () => getProfile() } }));
vi.mock('./serviceApi', () => ({ serviceApi: { listServices: () => listServices() } }));
vi.mock('./payoutApi', () => ({ payoutApi: { getPayoutAccount: () => getPayoutAccount() } }));

const { getSetupProgress } = await import('./homeApi');

const noAccount = { bankName: '', accountLast4: '', accountName: '', verified: false, maskedPhone: '' };

beforeEach(() => {
  getProfile.mockResolvedValue({ profile: { name: 'Acetekh', trade: 'Pest Control', location: null, hours: null, logo: null } });
  listServices.mockResolvedValue([]);
  getPayoutAccount.mockResolvedValue(noAccount);
});

describe('the Finish setting up list', () => {
  it('reads the profile, services and payout account', async () => {
    expect(await getSetupProgress()).toEqual({ profileDone: 2, profileTotal: 5, servicesCount: 0, payoutAdded: false });
  });

  it('counts services and sees a saved payout account', async () => {
    listServices.mockResolvedValue([{ id: 's1' }, { id: 's2' }]);
    getPayoutAccount.mockResolvedValue({ ...noAccount, bankName: 'GTBank', accountLast4: '6789', verified: true });
    expect(await getSetupProgress()).toMatchObject({ servicesCount: 2, payoutAdded: true });
  });
});
