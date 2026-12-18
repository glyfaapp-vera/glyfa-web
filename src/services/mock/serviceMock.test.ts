import { beforeEach, describe, expect, it } from 'vitest';
import { addDays, dateKey } from '@/lib/availability';
import { mockBusinessControls } from './businessMock';
import { mockBookableService, mockOfferedServices, mockServiceApi, mockServiceControls, mockServiceCount } from './serviceMock';

beforeEach(() => {
  window.localStorage.clear();
});

const names = async () => (await mockServiceApi.listServices()).map((service) => service.name);

describe('pause, retire and delete (mock)', () => {
  beforeEach(() => {
    mockBusinessControls.setRole('owner');
    mockServiceControls.fillWithSamples();
  });

  it('a paused service stays in the list but can’t be booked', async () => {
    const until = addDays(dateKey(new Date()), 7);
    await mockServiceApi.pauseService('s1', { until, showBack: true });
    expect((await mockServiceApi.listServices())[0]?.pause).toEqual({ until, showBack: true });
    expect(mockOfferedServices()[0]).toMatchObject({ id: 's1', backOn: until });
    expect(mockBookableService('s1')).toBeUndefined();

    await mockServiceApi.pauseService('s1', { until, showBack: false });
    expect(mockOfferedServices().some((service) => service.id === 's1')).toBe(false);

    await mockServiceApi.resumeService('s1');
    expect(mockBookableService('s1')).toBeDefined();
  });

  it('a pause ends by itself on its day', async () => {
    await mockServiceApi.pauseService('s1', { until: dateKey(new Date()), showBack: true });
    expect((await mockServiceApi.listServices())[0]?.pause).toBeNull();
  });

  it('retiring takes it off the page, restoring brings it back as it was', async () => {
    const [before] = await mockServiceApi.listServices();
    await mockServiceApi.archiveService('s1');
    expect(await names()).not.toContain('Braids');
    expect(mockOfferedServices().some((service) => service.id === 's1')).toBe(false);
    expect((await mockServiceApi.listRetired()).map((service) => service.name)).toEqual(['Braids', 'Silk press']);
    // an edit to another service must not lose the retired ones
    await mockServiceApi.updateService('s2', { price: 13000 });
    await mockServiceApi.restoreService('s1');
    expect((await mockServiceApi.listServices())[0]).toEqual(before);
  });

  it('deletes only what was never booked', async () => {
    await expect(mockServiceApi.deleteService('s1')).rejects.toMatchObject({ code: 'conflict' });
    const { service } = await mockServiceApi.createService({ ...(await mockServiceApi.getService('s1')), name: 'Test braids' });
    await mockServiceApi.deleteService(service.id);
    expect(await names()).not.toContain('Test braids');
    expect(await mockServiceApi.listRetired()).toHaveLength(1);
  });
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
