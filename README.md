# glyfa web

Frontend for glyfa. Right now it's the auth screens: sign up, sign in, "where you're signed in" and account recovery for when someone loses their number. Everything after sign-in (`/app`) is a placeholder until those screens are designed.

React 19, TypeScript, Vite, Tailwind 4, React Router.

## Running it

Needs Node 20.19+ or 22.12+ (Vite 8).

```sh
npm install
cp .env.example .env.local
npm run dev
```

By default it runs against a mock API built into the app, so you don't need the backend to click through every screen.

Other scripts:

```sh
npm test        # vitest
npm run lint
npm run build   # output in dist/
```

## Env

| Variable | What it does |
| --- | --- |
| `VITE_API_URL` | Backend base URL including `/api/v1`, no trailing slash |
| `VITE_USE_MOCK_API` | `true` (default) uses the mock everywhere. `false` uses the real backend for the parts that are live |

To run against staging, put this in `.env.local` (ask the backend team for the URL; don't commit it) and use `npm run dev` (port 5173, which staging's CORS allows):

```sh
VITE_API_URL=<staging API URL>/api/v1
VITE_USE_MOCK_API=false
```

Only the parts marked live in [src/services/backendLive.ts](src/services/backendLive.ts) call the backend: sign up, sign in, sessions and the business profile. Everything else (recovery, Home, passkeys, team, payout, services, bookings) stays on its mock until the backend ships it. Staging sends real SMS codes, so use a number you have.

## Testing with the mock

The mock decides what happens based on the last 4 digits of the phone number:

| Number ends in | What happens |
| --- | --- |
| `5678` | Has an account. Sign up says "already registered", sign in works |
| `1111` | Has an account. WhatsApp fails so the code goes by SMS |
| `0000` | WhatsApp and SMS both fail |
| anything else | Sign up sends by WhatsApp, sign in says "number not found" |

Codes: `1234` works, `0000` is expired, anything else is wrong. 5 wrong codes locks the number for 15 minutes.

Recovery: put `fail` in a proof photo's filename to make the upload fail. The review outcome is picked with the "Dev only" buttons on the under-review screen.

## For the backend

All API calls go through one interface per feature (`AuthApi` in [src/services/authTypes.ts](src/services/authTypes.ts), `BusinessApi`, and so on). Each has a mock and a real version in [src/services/real/](src/services/real/). Screens never call `fetch` directly, so when the backend changes, only the `*Real.ts` file should need to.

Every path below is relative to `VITE_API_URL` (`…/api/v1`). Responses come wrapped as `{ success, message, data }` and [http.ts](src/services/http.ts) hands the screens only `data`. Errors come as `{ statusCode, error, message, data? }`. There are no error codes, so the clients map by HTTP status.

**Sign up, sign in and sessions (live on staging)**

The backend is the source of truth here: see the Swagger at `/api/v1/docs`. Client code is in [authReal.ts](src/services/real/authReal.ts).

| Method | Path | Used for |
| --- | --- | --- |
| POST | `/auth/signup/phone/check` | sign up: stop early if the number already has an account |
| POST | `/auth/signup/phone/initiate` | sign up: send the code (and resend) |
| POST | `/auth/signup/phone/verify` | sign up: check the code, get a `verificationToken` |
| POST | `/auth/signup/register` | create the account and business, get the access token |
| POST | `/auth/signin/phone/initiate` | sign in: send the code (and resend) |
| POST | `/auth/signin/phone/verify` | sign in: check the code and sign straight in |
| GET | `/auth/sessions` | "Where you are signed in" |
| DELETE | `/auth/sessions/:id` | sign out one device, and this one on "Sign out" |
| DELETE | `/auth/sessions/others` | sign out everywhere else |
| GET | `/services` | the trade list for "What do you do?" (sign up and the profile) |

How the screens' states map:
- A wrong code is a 400 with `data.attemptsLeft`.
- A 400 without it, a 404 (no code waiting) or a 409 (code already used) shows as expired.
- A 429 with `lockedUntil` shows as locked.
- A 503 when sending means the SMS didn't go out.

`device` is `{ deviceId, platform: "web", model, osVersion }`. `deviceId` is a random UUID kept in the browser ([deviceId.ts](src/lib/deviceId.ts)). Codes only go by SMS for now, so the code screen doesn't mention WhatsApp when the real API is on.

Trades: screens use the trade's name. [trades.ts](src/services/real/trades.ts) sends the matching id, or the "Others" id plus `alternateTrade` for anything typed under "Other".

**Recovery (not on the backend yet, our proposal)**

None of these need a session, since the user can't sign in yet. These stay on the mock until `recovery` is live in `backendLive.ts`.

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| POST | `/recovery/uploads` | multipart `file` (max 10 MB) | `{ fileId }` |
| POST | `/recovery` | `{ oldPhone, newPhone, photos, customerPhone? }` | `{ reference, submittedAt }` |
| GET | `/recovery/:ref/status` | | `{ status, ... }` |
| POST | `/recovery/:ref/proof` | `{ fileId }` | 204 |
| DELETE | `/recovery/:ref` | | 204 |
| POST | `/recovery/:ref/otp` | `{ phone }` | `{ channel, resendAvailableAt }` |
| POST | `/recovery/:ref/complete` | `{ verificationToken, device }` | `{ session, result }` |
| GET | `/recovery/:ref/decision` | | decision log (needs session) |

While a case is under review the app polls `/status` every 30 seconds.

Because these are open, `reference` needs to be long and random (not `REC-0001`). The endpoints should also be rate limited. Otherwise someone can guess references and check or cancel other people's cases.

Exact shapes for everything are in [authTypes.ts](src/services/authTypes.ts) and [types/auth.ts](src/types/auth.ts). Phone numbers are E.164 (`+2348012345678`), dates are ISO 8601 strings.

**Business profile (M-02, live on staging)**

All need a session. Client code is in [businessReal.ts](src/services/real/businessReal.ts), and the screens' shapes are in [businessTypes.ts](src/services/businessTypes.ts).

| Method | Path | Used for |
| --- | --- | --- |
| GET | `/business/profile` | the profile screen and the Home header |
| PATCH | `/business/profile` | name and trade, on "Save and publish" |
| PATCH | `/business/location` | area (`city`) and landmark, on "Save and publish" |
| PUT | `/business/opening-hours` | all seven days, on "Save and publish" |
| PUT | `/business/logo` | multipart `logo` (PNG or JPG here, max 5 MB), stored as soon as it's uploaded |

Opening times go as `1970-01-01THH:MM:00.000Z` and are read back the same way, so 09:00 stays 09:00.

Not on the backend yet, so handled in the client for now:
- **Change history:** shows empty.
- **Roles:** whoever is signed in is the owner.
- **"Use my initials" for the logo:** lasts until the page reloads.
- **Public booking page link:** hidden.

**Team and roles (M-45)**

Owner only unless noted: staff get 403. Client code is in [src/services/real/teamReal.ts](src/services/real/teamReal.ts) and [src/services/real/bookingReal.ts](src/services/real/bookingReal.ts); shapes are in [teamTypes.ts](src/services/teamTypes.ts) and [bookingTypes.ts](src/services/bookingTypes.ts).

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/team` | | `{ members, invites, plan: { name, staffLimit } }` |
| POST | `/team/invites` | `{ name, phone }` | the new invite `{ id, name, phone, sentAt }` |
| POST | `/team/invites/:id/resend` | | the invite with a new `sentAt` |
| DELETE | `/team/invites/:id` | | 204 |
| DELETE | `/team/members/:id` | | `{ removedAt }` |
| GET | `/team/permissions` | | `{ showPhonesToStaff }` |
| PUT | `/team/permissions/phone-numbers` | `{ showPhonesToStaff }` | the logged change `{ id, summary, actorName, actorRole, at }` |
| GET | `/team/permissions/changes` | | changes, newest first |
| GET | `/team/members/:id/preview` | | `{ name, bookings }`, what that staff member sees on Home |
| GET | `/me` | | `{ name, role, phone, businessName }` (anyone signed in) |
| GET | `/bookings/:id` | | booking detail; staff get 403 for someone else's booking |
| POST | `/bookings/:id/mark` | `{ mark: "arrived" \| "done" \| "no-show" }` | the booking |
| DELETE | `/bookings/:id/mark` | | the booking, with its latest mark taken back |
| POST | `/bookings/:id/change-requests` | `{ change: "move" \| "give" \| "cancel", note }` | 204. Staff only, for their own bookings |
| GET | `/business/team-activity?page&filter` | `filter` is `all`, `refused` or `request` | a page of `{ id, kind, summary, actorName, actorRole, at, booking?, note? }`, newest first. Owner only |
| GET | `/business/team-activity/counts` | | `{ refused, requests }`. Owner only |

**Marking visits (M-33).** A booking carries `marks: { arrivedAt, arrivedBy, doneAt, doneBy, noShowAt }`. The server has to check the rules itself: only on the day, done only after arrived, no-show from 15 minutes after the start. Anything else is a 409. When staff ask for or try to mark someone else's booking, answer 403 and record it in team activity as `refused`. Staff never receive prices, history or, unless the owner turned it on, the phone number. `summary` reads after the name ("marked Ada arrived").

Pending invites count against `staffLimit`. Removing a member must end their sessions at once and keep their past bookings with the business. With phone numbers off, `/bookings/:id` must leave `customerPhone` out (null) for staff, so the number never reaches their browser.

**Payout account and step-up (M-59)**

Owner only: staff get 403. Changing the payout account needs a step-up token, which the server gives out when a fresh check passes (passkey or code) and accepts for one change only. Client code is in [src/services/real/payoutReal.ts](src/services/real/payoutReal.ts).

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/payout-account` | | `{ bankName, accountLast4, accountName, verified, maskedPhone }` |
| POST | `/auth/step-up/passkey/options` | | WebAuthn request options |
| POST | `/auth/step-up/passkey` | the assertion | `{ token, method, expiresAt }` |
| POST | `/auth/step-up/code` | `{ channel }` | `{ channel }` |
| POST | `/auth/step-up/verify` | `{ code }` | `{ status: "ok", stepUp }` or `{ status: "wrong" }` |
| PUT | `/payout-account` | `{ bankName, accountNumber, stepUpToken }` | `{ account, changedAt, actorName, actorRole, method }`; 403 without a valid token, 404 when the bank's account name check finds nothing |
| POST | `/auth/step-up/recovery/uploads` | multipart `file`, `kind` | `{ fileId }` |
| POST | `/auth/step-up/recovery` | `{ fileIds: { "photo-id", selfie, "business-proof" } }` | `{ reference }` |
| GET | `/auth/step-up/recovery/:ref` | | `{ status: "in-review" }` or `{ status: "approved", decidedAt, evidence, sessionsEnded }` |

The bank list in [src/data/banks.ts](src/data/banks.ts) is a placeholder; the payment provider's list (with bank codes for the account name check) should replace it.

**Services (M-10)**

Live on the backend's `/business/services`. Retiring a service archives it, and `?includeArchived=true` lists the retired ones. Pausing until a date (with a choice to show "Back 10 Jan"), restoring and deleting a never-booked service (X-06) aren't in the API yet, so those actions are hidden with the real API. The table below is the original proposal.

Owner only: staff get 403. Money is whole naira. Client code is in [src/services/real/serviceReal.ts](src/services/real/serviceReal.ts) and shapes are in [serviceTypes.ts](src/services/serviceTypes.ts).

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/services` | | `Service[]` |
| POST | `/services` | `{ name, price, minutes, depositMode, depositKind, depositValue, materials, commissionPercent, bufferMinutes }` | `{ service, savedAt, actorName, actorRole }` |
| POST | `/services/:id/check-change` | `{ price, minutes }` | `{ upcoming, overlaps: [{ bookingId, startsAt, customerFirstName, wouldEndAt, nextStartsAt }] }` |
| PATCH | `/services/:id` | `{ price, minutes }` | `{ service, savedAt, actorName, actorRole, upcomingKept }` |

A service can't be saved without a name, a time and a price. Editing never changes bookings already made: they keep the accepted price, duration, deposit and policy (X-06). Materials, commission and margin are owner only and must never be sent to customers.

**Working hours and days off (M-16)**

Hours, breaks and days off use the backend's `business-calendar` endpoints. The calendar's bookings and the booking page's open times don't exist yet, so `availability` stays off in [backendLive.ts](src/services/backendLive.ts) and those two keep the proposed paths below. Client code is in [src/services/real/availabilityReal.ts](src/services/real/availabilityReal.ts) and shapes are in [availabilityTypes.ts](src/services/availabilityTypes.ts).

The web only signs owners in, so it uses the owner's `members/:memberId` routes, which also take the owner's own id. Staff will use the matching `/business/calendar/me` routes (with `?businessId=`), where owners can always edit their own calendar and staff need `canSetHours` or `canSetDaysOff`.

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/business/calendar/me?businessId` | | the signed-in member's calendar; used for the owner's own id and name |
| GET | `/business/staff` | | staff memberships; active ones join the owner in the people list |
| GET | `/business/calendar/members/:memberId` | | `{ member, timeZone, permissions, weeklyHours, daysOff }` |
| PUT | `/business/calendar/members/:memberId/weekly-hours` | all seven days: `{ monday: { enabled, openingTime, closingTime, breaks: [{ name, startTime, endTime }] }, … }` | the calendar |
| GET | `/business/calendar/members/:memberId/days-off/conflicts?startDate&endDate` | | `{ bookings: [{ bookingId, serviceName, startsAt, endsAt }] }`, upcoming bookings in the range. Saves nothing |
| POST | `/business/calendar/members/:memberId/days-off` | `{ startDate, endDate, reason, bookingDecisions: [{ bookingId, decision }] }` | `{ dayOff, notifications }` |
| GET | `/calendar/bookings?from&to&memberId` (proposed) | | `[{ id, startsAt, endsAt, service, customerFirstName, status, staffId, staffName }]`; no `memberId` means everyone (owner only) |
| GET | `/availability/:memberId/open-times?date` (proposed) | | `{ times: ["09:00", …] }`, exactly what the booking page offers |

Times of day are sent as `1970-01-01THH:MM:00.000Z`, the same as the business opening hours, and read back unchanged. They are wall-clock times in the business's `timeZone` (e.g. `Africa/Lagos`); the `Z` is only the format, so nothing is converted. Dates are `YYYY-MM-DD`, inclusive. The backend keeps breaks per day; the app shows a break that repeats with the same name and times as one break on several days, and sends it back on each of those days. An hours or breaks change replaces the whole week, and closed days are sent with no breaks.

`reason` is `leave`, `sick`, `training` or `other` and is never sent to customers. Every booking in a day off's range needs a decision: `ask_to_rebook` (message the customer with new times) or `keep` (leave the booking as it is). The app sends the one choice the owner made on the clash step for all of them. Hours and breaks changes have no booking preview on the backend, so they never show the clash step.

The server must never offer a time outside working hours, inside a break or on a day off, whatever the app sends (GB0-132).

**Customers and marketing consent**

The backend has `/business/customers` (list, add, edit, change history, CSV import, marketing consent agree and withdraw). Live, in [customerReal.ts](src/services/real/customerReal.ts). What the screens need that the API doesn't have:

- staff recording a yes for the customer of their own booking (M-38.8); agree is owner only
- taking back one consent entry just after it was saved (Undo)
- the counts above the list, and a filter for imported contacts only (`added` covers imported and manual)
- a customer's visits and last visit
- how many are left out of the marketing list, and why

Everyone starts as not agreed, imported contacts too. A withdrawal takes effect at once and is added to the history, never replacing the yes before it.

**Staff commission (proposed)**

Today the API has one `staffCommissionPercentage` on each service. M-36 replaces it with a rate per person. The screens follow the `team` switch: [commissionReal.ts](src/services/real/commissionReal.ts) saves a percent per person and service, and the rest of this section is still proposed. Shapes are in [commissionTypes.ts](src/services/commissionTypes.ts). Owner only.

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/business/commission` | | `{ planName, defaultPercent, people: [{ memberId, name, role, title?, kind, value, serviceRates, services }] }` |
| PATCH | `/business/commission` | `{ defaultPercent }` | the same |
| PUT | `/business/commission/:memberId` | `{ kind, value, serviceRates }` | the same |
| GET | `/business/commission/margins?serviceId` | | `{ margin, commissionPaid, visits }` for the last 30 days |

`kind` is `percent` or `fixed` (whole naira per visit). `value` is null for someone on the default. `serviceRates` holds only the services with their own rate. The owner earns no commission. A change applies to visits from that day, so each visit has to keep the rate it was done at. Rates, other people's pay and margins are never sent to staff (R-46).

**Staff hours and time off (proposed)**

M-34 needs three things the `business-calendar` endpoints above don't have: a choice of who takes each booking, a permission to block your own time, and time off requests. Until then the screens run on [teamHoursMock.ts](src/services/mock/teamHoursMock.ts). Shapes are in [teamHoursTypes.ts](src/services/teamHoursTypes.ts). The paths are suggestions.

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/business/team-hours` | | everyone's hours, the owner first: `[{ id, name, role, title?, weekly, breaks, timeOff, canBlockOwnTime }]`. Owner only |
| GET | `/business/team-hours/me` | | the signed-in person's own hours |
| POST | `/business/team-hours/:memberId/check` | `{ weekly, breaks, canBlockOwnTime }` | the bookings the change would leave without anyone, each with who could take it: `[{ booking, takers }]`. Saves nothing. Owner only |
| PUT | `/business/team-hours/:memberId` | the same, plus `decisions` | `{ person, sorted, undoId }`. Owner only |
| POST | `/business/team-hours/undo/:undoId` | | nothing. Puts the hours and the moved bookings back. Owner only |
| POST | `/business/team-hours/me/time-off` | `{ date, start?, end?, reason }` | `{ status: 'blocked' }`, or `{ status: 'has-bookings', bookings }` with nothing saved |
| POST | `/business/team-hours/me/time-off-requests` | the same | nothing. Sends it to the owner |
| GET | `/business/time-off-requests` | | `[{ id, person, date, start?, end?, reason, bookings: [{ booking, takers }] }]`. Owner only |
| POST | `/business/time-off-requests/:id/accept` | `{ decisions }` | nothing. Owner only |
| POST | `/business/time-off-requests/:id/decline` | | nothing. Owner only |

`decisions` has one entry per booking id: `{ kind: 'give', memberId }` or `{ kind: 'rebook' }`. A save is refused as a whole when a booking has no decision or its taker is no longer free. `takers` are people who do that service, work then and have nothing else on. Time off without `start` and `end` is the whole day. A request that's still waiting does not block the time, so customers can still book it. Staff never receive anyone else's hours, and the server has to check `canBlockOwnTime` itself.

**Removing staff (GB0-169, proposed)**

The API can't remove a staff member yet. M-35 runs on [removeStaffMock.ts](src/services/mock/removeStaffMock.ts). Shapes are in [removeStaffTypes.ts](src/services/removeStaffTypes.ts). The paths are suggestions. Owner only.

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/business/team/profiles` | | everyone, the owner first: `[{ id, name, role, title?, phone, services, weekly, upcomingBookings, pastVisits, phonesSignedIn }]` |
| GET | `/business/team/:memberId/bookings-to-sort` | | `[{ booking, takers, onlyThem }]`, soonest first |
| POST | `/business/team/:memberId/removal` | `{ decisions }` | the removal, below |
| GET | `/business/team/:memberId/removal` | | the same, asked about every 0.7 seconds while the owner watches |
| GET | `/business/team/:memberId/past-visits?page` | | `{ name, visits, customers, mostBooked, page }`. Must keep working after they're removed |

`decisions` works as in staff hours above, with one more kind: `{ kind: 'cancel' }`. `onlyThem` is true when nobody else does that service. The removal is `{ memberId, name, outcomes, bookingsSorted, customersTold, phones, endsBy, removedAt, pastVisits }`, and `removedAt` is null until it's done. It has to finish on the server even if the owner closes the page. Every session the person has must end within a minute, and their next request should get a 401 that says they were removed, by whom and from which business, so the app can show "You've been signed out". A cancelled visit's deposit goes back the way it was paid.

**Public profile and booking link (M-17, proposed)**

A business's link opens its profile, then a list of services, then the M-15 booking page. Until this exists it runs on [publicProfileMock.ts](src/services/mock/publicProfileMock.ts), behind the `bookings` switch in [backendLive.ts](src/services/backendLive.ts). Shapes are in [publicProfileTypes.ts](src/services/publicProfileTypes.ts). The paths are suggestions.

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/business/public-profile` | | the profile below. Owner only |
| GET | `/public/booking/:slug` | | the same profile. Public, no sign-in. 404 for an unknown link |
| GET | `/public/booking/:slug/services/:serviceId/staff` | | `[{ id, name, role, title? }]`, everyone customers can book for it, the owner last. Public |
| GET | `/public/booking/:slug/services/:serviceId/first-free` | | `{ staffId }`, whoever can start that service soonest in the next 7 days, or null. Public |

The profile is `{ slug, name, trade, area, logoUrl, verified, jobsDone, about, today: { opens, closes } | null, nextFree, services: [{ id, name, minutes, price, depositMode, deposit }] }`. `today` is null when they're closed. `nextFree` is the soonest start for any service. `slug` is the one `GET /business/profile` already returns. `verified`, `jobsDone` and `about` (one sentence about the business) are new. Never send materials, commission or customers here.

**Booking without a deposit.** `POST /public/booking/:slug/holds/:holdId/confirm` with `{ requestId }` books with nothing paid and returns the same as `/pay`. It's for services with no deposit or an optional one; the server has to answer 403 when the deposit is required. Services on the booking page carry `depositOptional`.

**Link preview.** For the photo, name and description to show in WhatsApp (M-17.10), the server has to put Open Graph tags for that business in the HTML it returns for `/book/:slug`. WhatsApp doesn't run the app's code, so the app can't do this.

**Plans and prices (landing page, proposed)**

The landing page's pricing section loads its plans instead of having them written into the page. Until this exists it runs on [pricingMock.ts](src/services/mock/pricingMock.ts), behind the `pricing` switch in [backendLive.ts](src/services/backendLive.ts). Client code is in [pricingReal.ts](src/services/real/pricingReal.ts) and shapes are in [pricingTypes.ts](src/services/pricingTypes.ts).

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/plans` | | `{ plans: [plan], extraMessages: { price, bundle } }`. Public, no sign-in |

A plan is `{ id, audience, name, tagline, monthlyPrice, priceLabel?, quarterlyDiscountPercent, perProfileFee?, trialDays?, note?, highlighted, features, action }`. `audience` is `owner` or `partner`. Prices are whole naira. `monthlyPrice` is null for free and custom plans, which send `priceLabel` (`Free`, `Custom`) instead. `quarterlyDiscountPercent` is null for monthly-only plans. `action` is `trial`, `apply`, `subscribe` or `contact`; the page words the button.

The app works out the quarterly price (three months less the discount, rounded to whole naira), the saving, the "Save 10% quarterly" pill and the switch label from these numbers, so a price change needs no app release.

**Launch waitlist (proposed)**

`/waitlist` is the public page where business owners leave a number before glyfa opens. Until these exist it runs on [launchWaitlistMock.ts](src/services/mock/launchWaitlistMock.ts), which keeps no numbers and sends no texts, behind the `launchWaitlist` switch in [backendLive.ts](src/services/backendLive.ts). Don't put the page on glyfaapp.com before the switch is on. Client code is in [launchWaitlistReal.ts](src/services/real/launchWaitlistReal.ts). This isn't the customers' waitlist for a full day (M-21).

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| POST | `/launch-waitlist` | `{ phone }` (E.164) | `{ id, phone, alreadyJoined }`. Public. Sends the "You're on the list" text, except when the number had already joined |
| PATCH | `/launch-waitlist/:id` | `{ trade, area }` | Public, optional step. `trade` is `hair`, `barbing`, `tailoring`, `makeup`, `nails`, `other` or null; `area` is free text. `id` must be hard to guess |

`POST` should be rate limited, since anyone can enter any number and each new one is sent a text.

**Every request sends**

- `Accept-Language` with the user's language (`en` for now; `ig`, `yo`, `ha` later)
- `Authorization: Bearer <token>` once signed in
- cookies (`credentials: 'include'`), so cookie sessions work too

### Still to agree

- [ ] Booking link address: `glyfa.link/<slug>` on screen is a placeholder until the backend provides the real one. Until then the app copies, sends and puts in the QR code its own `/book/<slug>`. A printed code keeps the address it was made with, so owners shouldn't print any before this is settled (backend).
- [ ] Customer's name and phone number: nothing on the booking pages asks for them yet (design).
- [ ] Staff change requests (M-33): how the owner answers one, and what staff see afterwards. Only the request itself is designed (design, product).
- [ ] Staff time off (M-34): what happens to a customer's WhatsApp message when the owner presses Undo after bookings were moved? The design sends it on save (product).
- [ ] Plans and prices: a public `GET /plans` for the landing page (see above). Should the same list drive billing in the app, so the two can't disagree?
- [ ] Opening hours: are the `1970-01-01T09:00Z` times UTC or Lagos time? Read and written as-is for now.
- [ ] Sign out this session: is `DELETE /auth/sessions/:ownId` right, or will there be a sign-out endpoint?
- [ ] The 200 response of `/auth/signup/phone/initiate` isn't documented. We check the number first, then read `resendAvailableAt`.
- [ ] The previous sign-in (time and device) for the "Signed in" screen isn't returned yet.
- [ ] Trade list has no hair or beauty trades, while the service catalogue examples are salon services (product).
- [ ] `/services` clash between the trade list and the service catalogue (see Services).
- [ ] Business names must be unique (409). Intended?
- [ ] WhatsApp codes: the design sends by WhatsApp first; staging sends SMS only (product).
- [ ] Bearer token in localStorage (staging issues a 30-day token) or an httpOnly cookie? Cookie is safer.
- [ ] OTP resend cooldown. Staging sends `resendAvailableAt`; the design shows 0:45. (PM)
- [ ] Locations list for sign up (states only or LGAs too?). Still a hardcoded list of states.
- [ ] Contact support. The button exists in recovery but there's no screen or address for it yet.
- [ ] Role and business in the sign-up and sign-in responses. The app needs them to know which screens to show (GB0-112). Currently sign-up returns only `{ token, user: { displayName } }`.
- [ ] Idempotency key. Which header (`Idempotency-Key`?) do creates like bookings and payments send so retries don't duplicate (GB0-96)?
- [ ] Error code for an invalid or outdated change, for example editing something that was already cancelled (GB0-95), so the app can show a message and reload.
- [ ] Error code for "step-up check required" (GB0-116), so the app knows when to ask for a fresh code.
- [ ] Working hours: must a staff member's hours sit inside the business opening hours? Not enforced in the app yet (product).
- [ ] Days off: half days, removing a day off, and whether staff need the owner's approval ("where allowed" in the permissions matrix) (product, design).
- [ ] "Ask them to rebook" sends WhatsApp in the design; staging sends SMS only. Which channel, and what does the message say? (product)

## Docs

- [docs/sprint1-frontend.md](docs/sprint1-frontend.md): what each Sprint 1 screen has to do, taken from the Jira tickets. Check each design against it before building.
- [docs/permissions.md](docs/permissions.md): who can see and do what (owner, staff, customer, partner). Proposed, not final.

## Where things are

```
src/
  flows/       signup, signin, recovery: one folder per flow, one file per step
  components/  ui/ (buttons, inputs, modals...), auth/ (layout, heading), effects/
  services/    AuthApi interface, mock and real implementations, http client
  session/     signed-in session storage
  data/        copy and image URLs
  lib/         phone, time, device helpers
```

All the text shown on screen (titles, labels, error messages) is in [src/data/authCopy.ts](src/data/authCopy.ts) instead of being written inside each component. That makes it easy to edit wording or translate later.

## Deploying

Before the first deploy, the backend must add the web app's domain to its CORS allowlist (Daniel has said he'll do this once we have the domain). Until then every API call from the live site is blocked by the browser. Staging currently allows `http://localhost:5173` only.

It's a single-page app, so every path needs to serve `index.html`. [public/_redirects](public/_redirects) handles that on Netlify and Cloudflare Pages. Elsewhere you'll need the equivalent rewrite.
