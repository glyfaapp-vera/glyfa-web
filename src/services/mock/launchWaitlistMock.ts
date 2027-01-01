// numbers joined in this browser. one ending 0000 fails the first time, to see the error

import { AuthApiError } from '../authTypes';
import type { LaunchWaitlistApi } from '../launchWaitlistTypes';

const KEY = 'glyfa.mock.launchWaitlist';
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const read = (): string[] => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((phone) => typeof phone === 'string') : [];
  } catch {
    return [];
  }
};

const failed = new Set<string>();

export const mockLaunchWaitlistApi: LaunchWaitlistApi = {
  async join(phone) {
    await wait(700);
    const joined = read();
    const alreadyJoined = joined.includes(phone);
    if (phone.endsWith('0000') && !alreadyJoined && !failed.has(phone)) {
      failed.add(phone);
      throw new AuthApiError('server', 'Mock failure');
    }
    if (!alreadyJoined) localStorage.setItem(KEY, JSON.stringify([...joined, phone]));
    return { id: `launch-${phone.slice(-10)}`, phone, alreadyJoined };
  },
  async saveDetails() {
    await wait(500);
  },
};
