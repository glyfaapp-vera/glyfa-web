import { beforeEach, describe, expect, it } from 'vitest';
import { mockBusinessControls } from './businessMock';
import { mockServiceApi, mockServiceControls, mockServiceCount } from './serviceMock';

beforeEach(() => {
  window.localStorage.clear();
});

describe('service catalogue (mock)', () => {
  it('starts empty and remembers added services', async () => {
    expect(await mockServiceApi.listServices()).toEqual([]);
    await mockServiceApi.createService({
      name: ' Braids ', price: 8000, minutes: 180, depositMode: 'required', depositKind: 'fixed', depositValue: 2000,
      materials: 3000, commissionPercent: 20, bufferMinutes: 10,
    });
    const [service] = await mockServiceApi.listServices();
    expect(service?.name).toBe('Braids');
    expect(mockServiceCount()).toBe(1);
  });

  it('a longer Braids runs into the next booking; a shorter one does not', async () => {
    mockServiceControls.fillWithSamples();
    expect((await mockServiceApi.checkChange('s1', { price: 8000, minutes: 240 })).overlaps).toHaveLength(1);
    expect((await mockServiceApi.checkChange('s1', { price: 8000, minutes: 120 })).overlaps).toHaveLength(0);
  });

  it('a price change keeps upcoming bookings as booked', async () => {
    mockServiceControls.fillWithSamples();
    const result = await mockServiceApi.updateService('s1', { price: 9000, minutes: 180 });
    expect(result.service.price).toBe(9000);
    expect(result.upcomingKept).toBeGreaterThan(0);
  });

  it('staff are refused', async () => {
    mockBusinessControls.setRole('staff');
    await expect(mockServiceApi.listServices()).rejects.toMatchObject({ code: 'forbidden' });
  });
});
