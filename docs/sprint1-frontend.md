# Sprint 1: what the web app has to do

Taken from the Jira tickets on 30 Nov 2026 (project GB0, Sprint 1, ends 7 Dec). Use this to check each design before building it. If a design and this file disagree, ask before building. The ticket is the source of truth, so update this file if a ticket changes.

Who can see what is in [permissions.md](permissions.md).

## Status

| Feature | Frontend | Backend | Design |
| --- | --- | --- | --- |
| Sign up (M-01) | GB0-106 In UAT | GB0-108 To Do | done |
| Business profile (M-02) | GB0-118 In Dev | GB0-120 To Do | GB0-121 In Dev |
| Owner and staff roles (M-45) | GB0-110 To Do | GB0-112 To Do | GB0-111 In Dev |
| Step-up authentication (M-59) | GB0-114 To Do | GB0-116 To Do | GB0-117 In Dev |
| Biometric or passkey unlock (M-57) | GB0-123: not for web (mobile only) | GB0-124 To Do | GB0-127 In Dev |
| Service catalogue (M-10) | GB0-128 To Do | GB0-131 To Do | GB0-130 In Dev |
| Working hours and days off (M-16) | GB0-132 To Do | GB0-133 To Do | GB0-134 To Do |

Staging (3 Dec) has sign up, sign in, sessions, the business profile and the trade list; the web app uses them when `VITE_USE_MOCK_API=false`. Everything else is still built against the mock first. Which parts are live is set in `src/services/backendLive.ts`.

## Sign up (M-01, GB0-106)

- Build the sign-up screens to the design: navigation, API setup, toasts, device icons, shimmer loading, gooey dropdowns, and confetti on "Account ready" and "You're back in".
- Terms and Privacy: Annabelle attached the text to GB0-106 (Word and HTML). `/terms` and `/privacy` are still placeholders. The effective date may change with the go-live date.

## Business profile (M-02, GB0-118)

Built on the `business-profile` branch against the mock API. Designs: "M-02 · Business profile" (Desktop and Mobile).

- The owner sets the name, trade, location, opening hours and logo.
- Changes show on the public booking page within 1 minute. Don't promise "instant" in the copy.
- Each important change records who made it and when. The change history is owner only.
- **Trade:** pick one chip; "Other" opens a free-text field, saved as typed. The chips come from the backend's trade list (`GET /services`), the same list sign-up uses; "Other" is sent as the backend's "Others" trade plus `alternateTrade`. The trade shows under the name on the booking page.
- **Location (decided 2 Dec):** the state chosen at sign-up and the profile's area and landmark are separate fields. Sign-up keeps the state dropdown and doesn't fill the profile's location, so a new owner starts at 2 of 5 done, as in the design.
- **Opening hours:** Sunday starts closed. The day pop-up's Save stays disabled only while an open day has invalid times; saving a day as closed is allowed.
- **Logo:** PNG or JPG up to 5 MB. "Take a photo" shows on phones only, since on a laptop it would just open the file picker.
- **View booking page:** hidden until the booking page has an address.
- **Staff (2 Dec):** staff can't change the profile, so they get the design's "Only the owner can change this" screen on every profile address, including direct links, with "Go to my bookings". Annabelle's "read-only" was taken to mean "can't change it", which this design covers.

Still open:

- Save model. Does each row's Save publish straight away, or does "Save and publish" publish everything? Built as one publish at the end.
- The trade list on staging has no hair or beauty trades (product, asked 3 Dec).
- Sign-up's "Other" trade field reuses the profile's "Describe your trade" field; Tobi to confirm it's fine on sign-up.
- Sign-up sends the state as `location.state`; the profile sends its area as `location.city`. The backend marks location complete from the state alone, the app doesn't (decision above).
- "Use my initials" for the logo isn't stored by the backend, and the change history and roles aren't built yet.
- The backend stores the logo as soon as it's uploaded, not on "Save and publish".
- Before deploying: the backend must allow the web app's domain in CORS (Daniel will add it once we have the domain).

## Home and navigation

Built against mock data. Designs: "Home and navigation" (Desktop and Mobile) and "Home components".

- **After sign-up:** "Account ready", then "Go to Home". It replaces the old sign-up "ready" step.
- **Navigation:** a floating pill bar on phones and a sidebar on desktop. Owners see six tabs, staff see three. The active tab sits on a yellow pill that stretches between tabs with a goo effect.
- **Picture top right (decided 2 Dec):** the business logo from the profile's "Add your logo" step, for owner and staff. Initials until there is one.
- **Home during setup:** a checklist with Business profile, Services and prices, and Payout account. Sharing the booking link with no services shows "Add a service first".
- **Daily Home:** shown once all three are done. Quick actions, today's bookings and this month's counts.
- **Staff Home:** their own bookings only, with "Setup and money are owner only".
- **Greeting banner:** a text-free cut of the crystal art, with greeting, date and names drawn in code.
- **Not designed yet (placeholders):** Who owes, Stock, Record, Calendar, the quick actions, services, team, booking link, payout account, notifications, staff More. Sign out lives at the bottom of More until there's an account menu.

## Owner and staff roles (M-45, GB0-110)

Built against the mock. Designs: "Owner and staff roles" (Desktop and Mobile).

- **Owner:** Team (from More), add a staff member (Send stays disabled until the number is a full 11 digits), invite sent, who can see what, permission changes, and preview as staff.
- **Who can see what:** four fixed rows plus customer phone numbers. Turning numbers on needs a confirmation; every change is logged with the owner's name and time.
- **Staff:** Home shows their own bookings, "Ask the owner to change a booking" and the areas they can't open. Booking detail with Arrived / Done / No-show; the phone number shows only when the owner turns numbers on.
- **Refused, including direct links:** another staff member's booking ("You can't open this booking"), Team and every owner-only area ("Not available to staff").
- **Your profile:** tap "Signed in as …, staff" on Home. One role per business, set by the owner.
- **Decided 2 Dec:** "Your business" merges the Home and roles lists (business profile, services, team, booking link, customers and contacts, payments and deposits, sign in and security). Staff Home follows the roles design.
- **Still not designed:** staff accepting the invite, pending invites (resend, cancel), removing staff, the plan limit, what "Ask the owner" does, where "Stylist" comes from.

## Step-up authentication (M-59, GB0-114)

Built against the mock. Designs: "Step-up authentication" (Desktop and Mobile).

- **Payout account** (More): bank account, phone number and share your record, with Change bank account and Change phone number. Owner only; staff get "Not available to staff".
- **Confirm it's you:** Face ID (the passkey, with the animated glyph) or a fresh 4-digit code. Asked even on a device that's already signed in.
- **The change form only opens after a pass.** The pass is good for one change; the server refuses the change without it.
- **Change payout account:** bank dropdown (decided 2 Dec, instead of free text) and a 10-digit account number. The change is logged with who, when and how they were checked.
- **The check did not pass:** nothing changes; Try again or Recover access (Photo ID, Selfie, Business proof, reviewed by a person). Access recovered ends the other sessions and asks to sign in again.
- **Not designed yet:** what happens after the check for Change phone number, Share your record, the review status screen, and the account name shown before saving.

## Biometric or passkey unlock (M-57, GB0-123)

Annabelle said mobile only on 1 Dec. On 2 Dec Tobi designed it for desktop too, and the frontend decided web needs it. On web, "Face ID or fingerprint" is a passkey on the device (Touch ID, Windows Hello, Android fingerprint). Built against the mock; the backend needs passkey endpoints (see README).

- **Make sign-in quick:** shown once after the first sign-in. Every shortcut is off until the owner turns it on. A device without a reader sees "No Face ID or fingerprint here" and unlocks with a code.
- **Sign-in and security:** opened from More. Same switches, "Lock the app to try it", "Someone else is signed in?".
- **Unlock:** with the passkey on, the app opens locked in each new browser session. Face ID / fingerprint, or a one-time code. glyfa stays locked until one passes.
- **Sign-in is personal:** end another device's session; the incident is logged with device, time and who did it.
- **Continue with Google / Apple:** the switches are there, but linking needs M-58's sign-in flow, which isn't designed for web.
- **Codes (confirmed 2 Dec):** 4 digits, same as sign-up and sign-in. The design shows 6.

## Service catalogue (M-10, GB0-128)

Built against the mock. Designs: "Service catalogue" (Desktop and Mobile).

- **Add a service in four steps:** name, time and price; deposit; what it costs you; review. Next stays disabled until name, time and price are set.
- **Deposit:** required (customer can't book without paying), optional (offered) or none (no payment step); as a percentage or a fixed amount.
- **What it costs you** (owner only): materials, staff commission and buffer time, with "You keep" and the margin.
- **Editing a price or time** never changes bookings already made. A longer time that runs into existing bookings shows "This overlaps …" and needs a choice: keep them as booked, review each, or cancel.
- **Steppers** (price, deposit, materials, commission): + / − in ₦500 or 5% steps, tap the number to type an exact amount (decided 2 Dec). At a limit the button melts into the value. Liquid glass finish (decided 3 Dec).
- **Durations** 30 to 240 min on add and edit (decided 2 Dec).
- **Staff** get "Not available to staff" until a staff view is designed (decided 2 Dec).
- **Not designed yet:** Review each booking, and whether deposits need a payout account first.

## Working hours and days off (M-16, GB0-132)

- Set hours, breaks and leave.
- Times outside working hours are never offered to customers.
- Staff change only their own availability.
- If a change clashes with existing bookings, show the clash **before** saving.
- **Built (mock):** Calendar (bookings by day, Everyone or one person, week strip), Hours and days off, Weekly hours with the day editor, Breaks, Add days off, the clash screen, Days off saved, What customers see, and staff "Your hours".
- **Not designed yet, built to match:** "Add a break", a Breaks screen (staff and phones need one), and the saved screen after a weekly hours clash. The desktop clash shows as a page, not a pop-up.
- **Open:** removing a day off, half days, staff hours versus business opening hours, and the rebook message channel (see README, "Still to agree").

## Applies to every screen

- **Invalid or outdated changes (X-01, GB0-95).** The backend refuses changes that aren't valid, for example editing a booking that someone else already cancelled. Show a clear message and reload the latest data. Don't leave half-saved state.
- **Safe retries (X-02, GB0-96).** Every create request (booking, payment, refund) sends an idempotency key that stays the same across retries, so a double click or a retry on a bad connection doesn't create two.
- **Accessible, translatable and resilient (X-09, GB0-103).**
  - Works with screen readers and the keyboard.
  - Plain error messages.
  - Works on slow connections, with loading states and safe retries.
  - All text lives in copy files, not in components.
- **Apple or Google sign-in (M-58, GB0-85).** Mobile only for now (no frontend ticket). If web gets it later, it only works for accounts that already have a verified phone number.
