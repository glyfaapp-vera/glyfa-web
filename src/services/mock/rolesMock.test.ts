import { beforeEach, describe, expect, it } from 'vitest';
import { AuthApiError } from '../authTypes';
import { mockBookingApi } from './bookingMock';
import { mockBusinessControls } from './businessMock';
import { mockTeamApi } from './teamMock';

beforeEach(() => {
  window.localStorage.clear();
});

const asStaff = () => mockBusinessControls.setRole('staff');
const asOwner = () => mockBusinessControls.setRole('owner');

describe('owner and staff roles (mock)', () => {
  it('staff are refused on everything owner only', async () => {
    asStaff();
    await expect(mockTeamApi.getTeam()).rejects.toMatchObject({ code: 'forbidden' });
    await expect(mockTeamApi.getPermissions()).rejects.toBeInstanceOf(AuthApiError);
  });

  it("staff can open their own booking but not another staff member's", async () => {
    asStaff();
    await expect(mockBookingApi.getBooking('b1')).resolves.toMatchObject({ id: 'b1' });
    await expect(mockBookingApi.getBooking('b2')).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('customer numbers reach staff only when the owner turns them on', async () => {
    asStaff();
    expect((await mockBookingApi.getBooking('b1')).customerPhone).toBeNull();

    asOwner();
    const change = await mockTeamApi.setShowPhonesToStaff(true);
    expect(change.summary).toBe('Phone numbers turned on');
    expect(change.actorName).toBe('Ngozi');

    asStaff();
    expect((await mockBookingApi.getBooking('b1')).customerPhone).toBe('+2348025556748');
  });

  it('the owner always sees numbers', async () => {
    asOwner();
    expect((await mockBookingApi.getBooking('b2')).customerPhone).not.toBeNull();
  });

  it('every permission change is logged, newest first', async () => {
    asOwner();
    await mockTeamApi.setShowPhonesToStaff(true);
    const [latest] = (await mockTeamApi.getPermissionChanges({ page: 1 })).items;
    expect(latest?.summary).toBe('Phone numbers turned on');
  });
});

describe('missing bookings (mock)', () => {
  it('a booking that does not exist is not-found, for owner and staff', async () => {
    asOwner();
    await expect(mockBookingApi.getBooking('nope')).rejects.toMatchObject({ code: 'not-found' });
    asStaff();
    await expect(mockBookingApi.getBooking('nope')).rejects.toMatchObject({ code: 'not-found' });
  });
});
