// setup progress reads the business and services mocks. mockHomeControls can
// mark setup finished to get the daily Home

import type { HomeApi, HomeBooking } from '../homeTypes';
import { mockBusinessApi, mockBusinessControls } from './businessMock';
import { mockServiceCount } from './serviceMock';
import { MOCK_SIGNED_IN_STAFF_ID, MOCK_STAFF_BOOKINGS } from './teamMock';
import { withMarks } from './visitStore';

const SETUP_KEY = 'glyfa.mock.setupFinished';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function at(daysFromToday: number, hour: number, minute = 0) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

function readSetupFinished() {
  try {
    return window.localStorage.getItem(SETUP_KEY) === 'true';
  } catch {
    return false;
  }
}

export const mockHomeControls = {
  setSetupFinished(finished: boolean) {
    try {
      window.localStorage.setItem(SETUP_KEY, String(finished));
    } catch {
      // ignore
    }
  },
  getSetupFinished: readSetupFinished,
};

// the same visits staff mark, so the owner sees what was marked
function todaysBookings(): HomeBooking[] {
  const samples: HomeBooking[] = [
    { id: 'b1', startsAt: at(0, 10), service: 'Braids', customerFirstName: 'Ada', status: 'confirmed' },
    { id: 'b2', startsAt: at(0, 13, 30), service: 'Wig install', customerFirstName: 'Funke', status: 'confirmed' },
  ];
  return samples.map(withMarks);
}

export const mockHomeApi: HomeApi = {
  async getHome() {
    const { profile } = await mockBusinessApi.getProfile();
    await wait(150);
    if (mockBusinessControls.getRole() === 'staff') {
      // the same bookings the calendar and booking pages use
      const myBookings: HomeBooking[] = structuredClone((MOCK_STAFF_BOOKINGS[MOCK_SIGNED_IN_STAFF_ID] ?? []).map(withMarks));
      return { role: 'staff', myBookings };
    }

    const finished = readSetupFinished();
    const profileDone = Object.values(profile).filter((value) => value !== null).length;
    return {
      role: 'owner',
      setup: {
        profileDone: finished ? 5 : profileDone,
        profileTotal: 5,
        // fake a few when setup is forced finished
        servicesCount: finished ? Math.max(3, mockServiceCount()) : mockServiceCount(),
        payoutAdded: finished,
      },
      today: todaysBookings(),
      month: { jobsDone: 18, repeatCustomers: 9, trend: 'up' },
    };
  },
};

