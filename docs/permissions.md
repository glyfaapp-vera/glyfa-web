# Access and permissions matrix

**Status: proposed, not confirmed yet.** From GB0-112 (M-45, roles and permissions). Update this file when it's signed off.

Only the owner can see business records or share them. Staff see only the bookings assigned to them.

| Area | Owner | Staff | Customer | Partner |
| --- | --- | --- | --- | --- |
| Booking details (service, time, customer first name) | All bookings | Their own bookings only | Their own booking | Never |
| Customer phone number | Yes | Only if the owner turns it on | Their own | Never |
| Customer list and visit history | Yes | No | Their own history | Never |
| Mark a booking arrived, done or no-show | All | Their own | No | No |
| Reschedule, cancel or refund | Yes | No, asks the owner | Their own, within the policy | No |
| Log a job | Yes | Jobs they did, labelled with their name | Confirms it | No |
| Service prices, deposits and cancellation policy | Edit | See name and duration only | See before booking | No |
| Deposits, payouts and money owed | Yes | No | Their own payments and receipts | No |
| Business record and income statement | Yes | No | No | Only what the owner shares |
| Costs, margin and commission | Yes | No | No | No |
| Stock | Yes | No | No | No |
| Import and export contacts | Yes | No | No | No |
| Share record details with a partner | Yes, only the owner | No | No | Receives what is shared |
| Staff, plan and billing | Yes | No | No | No |
| Working hours and time off | Sets for everyone | Sets their own time off | No | No |
| Booking messages | All | Their own bookings | Their own | No |
| Activity log | Yes | No | No | No |

## Rules that follow from it

- The business record belongs to the business, so only the owner sees it or shares it. Staff can't be given this right.
- Staff sign in with their own phone number. Removing a staff member ends their access at once and their past bookings stay with the business.
- Staff see only what they need to do the job: service, time and customer first name for each of their bookings.
- A job logged by staff is labelled with their name and still needs the customer's confirmation.
- Every change records who made it and when. Only the owner can see that log.
- A partner never sees staff or customers, only what the owner chose to share.

## Notes for building it

- The backend enforces all of this. Hiding a screen on the web is for tidiness only, since staff must be refused even when they open a link directly (GB0-112).
- When the owner turns off customer phone numbers, the API shouldn't send them to staff at all. Hiding them in the UI isn't enough because the data is still visible in the browser.
- The sign-in response needs to include the user's role and business so the app knows which screens to show.

## Open questions

- [ ] Which roles use this web app? Owner and staff only? Or customers (public booking page) and partners too?
- [ ] Is this matrix final?
