import { beforeEach, describe, expect, it } from 'vitest';
import { prepareRecovery, RECOVERY_DRAFT_KEY } from './startRecovery';

beforeEach(() => window.sessionStorage.clear());

describe('prepareRecovery', () => {
  it('saves where recovery started and where to come back to', () => {
    prepareRecovery({ phone: '+2348012345678', startAt: 'cant-get-code', returnTo: '/signin/code' });
    expect(JSON.parse(window.sessionStorage.getItem(RECOVERY_DRAFT_KEY) ?? 'null')).toEqual({
      entry: { phone: '+2348012345678', startAt: 'cant-get-code', returnTo: '/signin/code' },
    });
  });

  it('returns the address of the first recovery screen', () => {
    expect(prepareRecovery({ phone: '', startAt: 'cant-get-code', returnTo: '/signin' })).toBe('/recovery/cant-get-code');
    expect(prepareRecovery({ phone: '', startAt: 'overview', returnTo: '/signin' })).toBe('/recovery/lost-number');
  });

  it('starts a fresh draft, dropping anything from an earlier attempt', () => {
    window.sessionStorage.setItem(RECOVERY_DRAFT_KEY, JSON.stringify({ newPhone: '+2348000000000' }));
    prepareRecovery({ phone: '', startAt: 'overview', returnTo: '/signin' });
    expect(JSON.parse(window.sessionStorage.getItem(RECOVERY_DRAFT_KEY) ?? '{}').newPhone).toBeUndefined();
  });
});
