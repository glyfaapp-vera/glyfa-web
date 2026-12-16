import { beforeEach, describe, expect, it } from 'vitest';
import { mockBusinessControls } from './businessMock';
import { mockServiceApi, mockServiceControls } from './serviceMock';

beforeEach(() => {
  window.localStorage.clear();
  mockBusinessControls.setRole('owner');
  mockServiceControls.fillWithSamples();
});

const enabledNames = (services: { name: string; enabled: boolean }[]) => services.filter((s) => s.enabled).map((s) => s.name);

describe('services per staff member (mock)', () => {
  it('starts Chioma on Braids and Wash and style, with what she earns', async () => {
    const { member, services } = await mockServiceApi.getStaffServices('m2');
    expect(member).toMatchObject({ name: 'Chioma', role: 'staff' });
    expect(enabledNames(services)).toEqual(['Braids', 'Wash and style']);
    // Braids is ₦8,000 and Chioma is on the 15% default
    expect(services[0]).toMatchObject({ staffEarns: 1200, businessKeeps: 6800 });
  });

  it('the owner does everything and earns no commission', async () => {
    const { services } = await mockServiceApi.getStaffServices('m1');
    expect(services.every((s) => s.enabled && s.staffEarns === 0 && s.businessKeeps === s.price)).toBe(true);
    await expect(mockServiceApi.setStaffServices('m1', [])).rejects.toMatchObject({ code: 'server' });
  });

  it('saving replaces the whole set', async () => {
    const saved = await mockServiceApi.setStaffServices('m2', ['s2']);
    expect(enabledNames(saved.services)).toEqual(['Wig install']);
    expect(enabledNames((await mockServiceApi.getStaffServices('m2')).services)).toEqual(['Wig install']);
  });

  it('refuses unknown services, unknown people and staff', async () => {
    await expect(mockServiceApi.setStaffServices('m2', ['nope'])).rejects.toMatchObject({ code: 'server' });
    await expect(mockServiceApi.getStaffServices('m9')).rejects.toMatchObject({ code: 'not-found' });
    mockBusinessControls.setRole('staff');
    await expect(mockServiceApi.getStaffServices('m2')).rejects.toMatchObject({ code: 'forbidden' });
  });
});
