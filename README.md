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
| `VITE_API_URL` | Backend base URL, no trailing slash |
| `VITE_USE_MOCK_API` | `true` (default) uses the mock, `false` calls `VITE_API_URL` |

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

All API calls go through one interface, `AuthApi` in [src/services/authTypes.ts](src/services/authTypes.ts). There are two versions of it. One is the mock. The other is [src/services/real/authReal.ts](src/services/real/authReal.ts) which makes the actual HTTP calls. Screens never call `fetch` directly, so when the real API differs from what's below, only `authReal.ts` should need to change.

The paths and payloads below are what I've assumed. Change whatever doesn't fit and I'll update the client.

**Codes**

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| POST | `/auth/signup/otp` | `{ phone }` | `{ channel, resendAvailableAt }` |
| POST | `/auth/signin/otp` | `{ phone }` | `{ channel, resendAvailableAt }` |
| POST | `/auth/otp/resend` | `{ phone, channel }` | `{ channel, resendAvailableAt }` |
| POST | `/auth/otp/verify` | `{ phone, code }` | see below |

`channel` is `"whatsapp"` or `"sms"`, whichever the code actually went out on. Verify returns one of:

```
{ status: "verified", verificationToken }
{ status: "wrong", attemptsRemaining }
{ status: "locked", lockedUntil }
{ status: "expired" }
```

**Accounts and sessions**

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| POST | `/auth/signup` | `{ phone, fullName, displayName, businessName, trade, location, verificationToken, device }` | `{ token, user: { displayName } }` |
| POST | `/auth/signin` | `{ verificationToken, device }` | `{ session, summary }` |
| POST | `/auth/signout` | | 204 |
| GET | `/auth/sessions` | | `DeviceSession[]` |
| DELETE | `/auth/sessions/:id` | | 204 |
| DELETE | `/auth/sessions/others` | | 204 |

`device` is `{ type, os, browser, name }` worked out from the browser, used for the "where you're signed in" list. Please read the User-Agent on your side too rather than trusting it.

**Recovery**

None of these need a session, since the user can't sign in yet.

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

**Business profile (M-02)**

All need a session. Client code is in [src/services/real/businessReal.ts](src/services/real/businessReal.ts) and shapes are in [src/services/businessTypes.ts](src/services/businessTypes.ts).

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/business/profile` | | `{ profile, viewer: { role, displayName }, ownerName, bookingPageUrl }` |
| PUT | `/business/profile` | the whole `profile` | `{ profile, savedAt, savedBy: { name, role } }` |
| POST | `/business/logo` | multipart `file` (PNG or JPG, max 5 MB) | `{ fileId, url }` |
| GET | `/business/profile/history` | | change entries, newest first: `{ id, summary, actorName, actorRole, at }[]` |

`profile` fields are `null` until set. Opening hours are per weekday (`mon` to `sun`) as `{ open, opens, closes }` with 24-hour `"HH:MM"` times. The PUT must refuse staff (403) and record one history entry per changed field with who made it and when.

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
| POST | `/bookings/:id/mark` | `{ mark: "arrived" \| "done" \| "no-show" }` | 204 |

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

Owner only: staff get 403. Money is whole naira. Client code is in [src/services/real/serviceReal.ts](src/services/real/serviceReal.ts) and shapes are in [serviceTypes.ts](src/services/serviceTypes.ts).

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/services` | | `Service[]` |
| POST | `/services` | `{ name, price, minutes, depositMode, depositKind, depositValue, materials, commissionPercent, bufferMinutes }` | `{ service, savedAt, actorName, actorRole }` |
| POST | `/services/:id/check-change` | `{ price, minutes }` | `{ upcoming, overlaps: [{ bookingId, startsAt, customerFirstName, wouldEndAt, nextStartsAt }] }` |
| PATCH | `/services/:id` | `{ price, minutes }` | `{ service, savedAt, actorName, actorRole, upcomingKept }` |

A service can't be saved without a name, a time and a price. Editing never changes bookings already made: they keep the accepted price, duration, deposit and policy (X-06). Materials, commission and margin are owner only and must never be sent to customers.

**Every request sends**

- `Accept-Language` with the user's language (`en` for now; `ig`, `yo`, `ha` later)
- `Authorization: Bearer <token>` once signed in
- cookies (`credentials: 'include'`), so cookie sessions work too

### Still to agree

- [ ] Error body. I'm expecting `{ error: { code, message, details? } }` and mapping `PHONE_ALREADY_REGISTERED`, `PHONE_NOT_FOUND`, `OTP_DELIVERY_FAILED`. Anything else shows a generic "something went wrong on our side". Staging currently returns the NestJS default (`{ statusCode, message, error }`) with no code field. Either add a `code` or tell me what to map from.
- [ ] Bearer token in localStorage or an httpOnly cookie? Cookie is safer; either works on this side.
- [ ] Base path. Is everything under `/api/v1`?
- [ ] OTP resend cooldown. Using 60s; the design shows 0:45. (PM)
- [ ] Trades list for "What do you do?" and the locations list (states only or LGAs too?). Both are hardcoded placeholders. Should they come from an endpoint?
- [ ] Contact support. The button exists in recovery but there's no screen or address for it yet.
- [ ] Role and business in the sign-up and sign-in responses. The app needs them to know which screens to show (GB0-112). Currently sign-up returns only `{ token, user: { displayName } }`.
- [ ] Idempotency key. Which header (`Idempotency-Key`?) do creates like bookings and payments send so retries don't duplicate (GB0-96)?
- [ ] Error code for an invalid or outdated change, for example editing something that was already cancelled (GB0-95), so the app can show a message and reload.
- [ ] Error code for "step-up check required" (GB0-116), so the app knows when to ask for a fresh code.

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

It's a single-page app, so every path needs to serve `index.html`. [public/_redirects](public/_redirects) handles that on Netlify and Cloudflare Pages. Elsewhere you'll need the equivalent rewrite.
