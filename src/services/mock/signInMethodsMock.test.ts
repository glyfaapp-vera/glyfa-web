import { beforeEach, describe, expect, it } from 'vitest';
import { mockSignInMethodsApi as api } from './signInMethodsMock';

beforeEach(() => window.localStorage.clear());

async function grantFor(change: 'link' | 'unlink') {
  const check = await api.startCheck('google', change);
  const result = await api.verifyCheck(check.challengeId, '1234');
  if (result.status !== 'verified') throw new Error('not verified');
  return result.value;
}

describe('mock sign-in methods', () => {
  it('turns down a wrong code', async () => {
    const check = await api.startCheck('google', 'link');
    await expect(api.verifyCheck(check.challengeId, '0000')).resolves.toMatchObject({ status: 'wrong' });
  });

  it('links and unlinks with a grant, once per grant', async () => {
    const grant = await grantFor('link');
    await expect(api.link('google', grant)).resolves.toMatchObject({ google: { account: 'ngozi.hair@gmail.com' } });
    await expect(api.link('google', grant)).rejects.toMatchObject({ code: 'unauthorized' });
    await expect(api.unlink('google', await grantFor('unlink'))).resolves.toMatchObject({ google: null });
  });

  it('needs a code first', async () => {
    await expect(api.unlink('apple', 'made-up')).rejects.toMatchObject({ code: 'unauthorized' });
  });
}, 15_000);
