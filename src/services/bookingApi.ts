// screens import from here. VITE_USE_MOCK_API=false switches to the real backend (mock by default)

import { USE_MOCK_API } from '@/config';
import type { BookingApi } from './bookingTypes';
import { mockBookingApi } from './mock/bookingMock';
import { realBookingApi } from './real/bookingReal';

export * from './bookingTypes';

export const bookingApi: BookingApi = USE_MOCK_API ? mockBookingApi : realBookingApi;
