// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { mockLaunchWaitlistApi as api } from './launchWaitlistMock';

describe('launch waitlist mock', () => {
  beforeEach(() => localStorage.clear());

  it('knows a number that joined before', async () => {
    expect((await api.join('+2348062217730')).alreadyJoined).toBe(false);
    expect((await api.join('+2348062217730')).alreadyJoined).toBe(true);
    expect((await api.join('+2348062217731')).alreadyJoined).toBe(false);
  });

  it('fails once for a number ending 0000, then works', async () => {
    await expect(api.join('+2348060000000')).rejects.toMatchObject({ code: 'server' });
    expect((await api.join('+2348060000000')).alreadyJoined).toBe(false);
  });
});
