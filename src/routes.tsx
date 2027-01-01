import { useSyncExternalStore, type ComponentType } from 'react';
import { createBrowserRouter, Navigate, Outlet, useLocation, useParams } from 'react-router';
import { StarTransition } from '@/components/effects/StarTransition';
import { wantsLanding } from '@/lib/landingLink';
import { isLocked, onLockChange } from '@/session/lockStore';
import { readSignedOutReason } from '@/session/sessionStore';
import { navCopy } from '@/data/homeCopy';
import { ErrorPage } from '@/pages/ErrorPage';
import { HoldingPage, showHoldingPage } from '@/pages/HoldingPage';
import { LandingPage } from '@/pages/landing/LandingPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { useSession } from '@/session/SessionProvider';

// the landing page ships with the first download; every other screen is fetched the first
// time someone goes to it, so visitors don't download the whole app

// a tab left open across a deploy asks for screen files that no longer exist. reload once
// to pick up the new ones, rather than showing the error page
const RELOADED_KEY = 'glyfa.reloadedForUpdate';
async function fetchScreen<T>(load: () => Promise<T>): Promise<T> {
  try {
    const loaded = await load();
    sessionStorage.removeItem(RELOADED_KEY);
    return loaded;
  } catch (error) {
    if (sessionStorage.getItem(RELOADED_KEY) !== '1') {
      sessionStorage.setItem(RELOADED_KEY, '1');
      window.location.reload();
      return new Promise<T>(() => {});
    }
    throw error;
  }
}

const screen =
  <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  async () => ({ Component: (await fetchScreen(load))[name] });

const legal = (kind: 'terms' | 'privacy') => async () => {
  const { LegalPage } = await fetchScreen(() => import('@/pages/LegalPage'));
  return { element: <LegalPage kind={kind} /> };
};

// every screen, with the star hand-off on top. until launch, glyfaapp.com shows only the
// holding page, legal pages included
function RootLayout() {
  if (showHoldingPage()) return <HoldingPage />;
  return (
    <>
      <Outlet />
      <StarTransition />
    </>
  );
}

// signed-out users go to /signin, a locked app goes to /unlock first
function RequireSession() {
  const { session } = useSession();
  const locked = useSyncExternalStore(onLockChange, isLocked);
  // signed in on another phone (M-32.8) or removed from the team (M-35.8): say so first
  if (!session) return <Navigate to={readSignedOutReason() ? '/signed-out' : '/signin'} replace />;
  if (locked) return <Navigate to="/unlock" replace />;
  return <Outlet />;
}

// "/" -> /app if signed in, otherwise the landing page. the glyfa logo always opens the landing page
/** /book/:slug/:serviceId/:staffId, from before the booking steps were redrawn (C-01 to C-07) */
function OldBookingLink() {
  const { slug = '', serviceId = '' } = useParams();
  return <Navigate to={`/book/${slug}/services?service=${encodeURIComponent(serviceId)}`} replace />;
}

function StartPage() {
  const { session } = useSession();
  const { state } = useLocation();
  return session && !wantsLanding(state) ? <Navigate to="/app" replace /> : <LandingPage />;
}

// DESIGN-PENDING: unbuilt tabs show a placeholder inside the shell
const PLACEHOLDERS: [string, string][] = [
  ['who-owes', navCopy.whoOwes],
  ['record', navCopy.record],
  ['payout-phone', 'Change phone number'],
  ['share-record', 'Share your record'],
  ['log-job', 'Log a job'],
  ['add-booking', 'Add booking'],
  ['review-bookings', 'Review each booking'],
];

// staff get the locked page for these, even by direct link
const OWNER_ONLY_PLACEHOLDERS = new Set(['who-owes', 'record', 'review-bookings', 'payout-phone', 'share-record', 'log-job', 'add-booking']);

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    // catches render errors from any route below
    errorElement: <ErrorPage />,
    // nothing to show for the moment a directly opened screen is being fetched
    HydrateFallback: () => null,
    children: [
      { index: true, element: <StartPage /> },
      { path: 'signup', element: <Navigate to="/signup/welcome" replace /> },
      { path: 'signup/:step', lazy: screen(() => import('@/flows/signup/SignUpFlow'), 'SignUpFlow') },
      { path: 'signin/:step?', lazy: screen(() => import('@/flows/signin/SignInFlow'), 'SignInFlow') },
      { path: 'recovery', element: <Navigate to="/recovery/lost-number" replace /> },
      { path: 'recovery/:step', lazy: screen(() => import('@/flows/recovery/RecoveryFlow'), 'RecoveryFlow') },
      // outside RequireSession: it's where the lock sends you
      { path: 'unlock/:step?', lazy: screen(() => import('@/flows/security/UnlockFlow'), 'UnlockFlow') },
      // the link in a staff invite (M-32), and the old phone after a sign-in moved
      { path: 'join/:invitationId/:step?', lazy: screen(() => import('@/flows/staff/StaffJoinFlow'), 'StaffJoinFlow') },
      // Google's pop-up comes back here (M-58, src/lib/googleSignIn.ts)
      { path: 'auth/google', lazy: screen(() => import('@/pages/auth/GoogleReturnPage'), 'GoogleReturnPage') },
      { path: 'signed-out', lazy: screen(() => import('@/pages/SignedOutPage'), 'SignedOutPage') },
      // where a business's link opens (M-17), then picking a time (M-15). no sign-in
      { path: 'book/:slug/:step?', lazy: screen(() => import('@/flows/book/BusinessPage'), 'BusinessPage') },
      // the customer's own booking from their WhatsApp link (C-10, C-12)
      // the public list for business owners waiting for glyfa to open. not the M-21 waitlist below
      { path: 'waitlist', lazy: screen(() => import('@/pages/launch/LaunchWaitlistPage'), 'LaunchWaitlistPage') },
      { path: 'waitlist/joined', lazy: screen(() => import('@/pages/launch/LaunchJoinedPage'), 'LaunchJoinedPage') },
      // the customer's place on a full day's waitlist (M-21)
      { path: 'waitlist/:entryId', lazy: screen(() => import('@/flows/waitlist/WaitlistPage'), 'WaitlistPage') },
      // the waitlist offer message's link (M-21.3), with the offer's one-use token
      { path: 'b/:slug/waitlist-offer', lazy: screen(() => import('@/flows/waitlist/WaitlistPage'), 'WaitlistPage') },
      { path: 'visit/:token/:view?', lazy: screen(() => import('@/flows/customerVisit/CustomerVisitPage'), 'CustomerVisitPage') },
      // older links to one service with one person start the new steps with that service picked
      { path: 'book/:slug/:serviceId/:staffId/:step?', element: <OldBookingLink /> },
      {
        element: <RequireSession />,
        children: [
          {
            path: 'app',
            lazy: screen(() => import('@/components/app/AppShell'), 'AppShell'),
            children: [
              { index: true, lazy: screen(() => import('@/pages/app/HomePage'), 'HomePage') },
              { path: 'more', lazy: screen(() => import('@/pages/app/MorePage'), 'MorePage') },
              { path: 'calendar', lazy: screen(() => import('@/flows/calendar/CalendarPage'), 'CalendarPage') },
              { path: 'calendar/hours/:step?', lazy: screen(() => import('@/flows/calendar/HoursFlow'), 'HoursFlow') },
              { path: 'calendar/block', lazy: screen(() => import('@/flows/calendar/BlockTimePage'), 'BlockTimePage') },
              { path: 'calendar/waitlist/:date', lazy: screen(() => import('@/flows/waitlist/OwnerWaitlist'), 'WaitlistDayPage') },
              { path: 'calendar/visit/:visitId/:view?', lazy: screen(() => import('@/flows/visit/VisitPage'), 'VisitPage') },
              // owner only, staff are sent to the locked page
              { path: 'calendar/bookings/:bookingId', lazy: screen(() => import('@/flows/calendar/BookingActivityPage'), 'BookingActivityPage') },
              // owner only, the screens send staff to the locked page themselves
              { path: 'stock/:itemId?', lazy: screen(() => import('@/flows/stock/StockPage'), 'StockPage') },
              { path: 'messages/:kind?', lazy: screen(() => import('@/flows/messages/MessagesPage'), 'MessagesPage') },
              { path: 'customers/view/:customerId/:view?', lazy: screen(() => import('@/flows/customers/CustomerPage'), 'CustomerPage') },
              { path: 'customers/:step?', lazy: screen(() => import('@/flows/customers/CustomersFlow'), 'CustomersFlow') },
              { path: 'commission', lazy: screen(() => import('@/flows/commission/CommissionPage'), 'CommissionPage') },
              { path: 'commission/margins', lazy: screen(() => import('@/flows/commission/MarginsPage'), 'MarginsPage') },
              { path: 'commission/person/:memberId', lazy: screen(() => import('@/flows/commission/PersonRatePage'), 'PersonRatePage') },
              { path: 'services', lazy: screen(() => import('@/flows/services/ServicesPage'), 'ServicesPage') },
              { path: 'services/keep/:serviceId?', lazy: screen(() => import('@/flows/stock/KeepPage'), 'KeepPage') },
              { path: 'services/item/:serviceId', lazy: screen(() => import('@/flows/services/ServicePage'), 'ServicePage') },
              { path: 'me', lazy: screen(() => import('@/pages/app/staff/MyProfilePage'), 'MyProfilePage') },
              // the screens themselves send staff to M-34.7 and owners away from My hours
              { path: 'team-hours', lazy: screen(() => import('@/flows/hours/TeamHoursPage'), 'TeamHoursPage') },
              { path: 'team-hours/:memberId/:step?', lazy: screen(() => import('@/flows/hours/PersonHoursPage'), 'PersonHoursPage') },
              { path: 'my-hours/:step?', lazy: screen(() => import('@/flows/hours/MyHoursPage'), 'MyHoursPage') },
              { path: 'time-off/:requestId', lazy: screen(() => import('@/flows/hours/TimeOffRequests'), 'TimeOffRequestPage') },
              { path: 'bookings/:bookingId', lazy: screen(() => import('@/flows/staffBookings/VisitPage'), 'VisitPage') },
              { path: 'ask-owner', lazy: screen(() => import('@/flows/staffBookings/AskOwnerPage'), 'AskOwnerPage') },
              // M-41. the settings send staff to the locked page themselves
              { path: 'alerts', lazy: screen(() => import('@/flows/alerts/AlertsPage'), 'AlertsPage') },
              { path: 'alerts/settings', lazy: screen(() => import('@/flows/alerts/AlertSettingsPage'), 'AlertSettingsPage') },
              // M-46. staff see their own
              // X-04. owner only, and the backup owner's side for staff
              { path: 'backup-owner/:step?', lazy: screen(() => import('@/flows/backupOwner/BackupOwnerPage'), 'BackupOwnerPage') },
              { path: 'take-over/:step?', lazy: screen(() => import('@/flows/backupOwner/TakeoverPage'), 'TakeoverPage') },
              // M-58.5. mock only until Google linking has its code step
              { path: 'sign-in-methods', lazy: screen(() => import('@/flows/signInMethods/SignInMethodsPage'), 'SignInMethodsPage') },
              { path: 'activity', lazy: screen(() => import('@/flows/activity/ActivityPage'), 'ActivityPage') },
              { path: 'activity/:entryId', lazy: screen(() => import('@/flows/activity/ActivityPage'), 'ActivityEntryPage') },
              // owner only, the page sends staff to the locked page itself
              { path: 'booking-link/link/:step?', lazy: screen(() => import('@/flows/share/BookingLinkPage'), 'BookingLinkPage') },
              { path: 'booking-link/:step?', lazy: screen(() => import('@/flows/share/ShareProfilePage'), 'ShareProfilePage') },
              { path: 'team', lazy: screen(() => import('@/pages/app/TeamPage'), 'TeamPage') },
              { path: 'team/add/:step?', lazy: screen(() => import('@/flows/team/AddStaffFlow'), 'AddStaffFlow') },
              // their profile, and removing them (M-35)
              { path: 'staff/:memberId/:step?', lazy: screen(() => import('@/flows/removeStaff/StaffProfilePage'), 'StaffProfilePage') },
              // DESIGN-PENDING: nothing links to a staff member's sign-in yet, their profile only counts the phones
              { path: 'staff/:memberId/sign-in', lazy: screen(() => import('@/pages/app/StaffSignInPage'), 'StaffSignInPage') },
              { path: 'staff/:memberId/services/:step?', lazy: screen(() => import('@/pages/app/StaffServicesPage'), 'StaffServicesPage') },
              ...PLACEHOLDERS.map(([path, title]) => ({
                path,
                lazy: async () => {
                  const { ComingSoonPage } = await fetchScreen(() => import('@/pages/app/ComingSoonPage'));
                  return { element: <ComingSoonPage key={path} title={title} ownerOnly={OWNER_ONLY_PLACEHOLDERS.has(path)} /> };
                },
              })),
            ],
          },
          { path: 'app/welcome', lazy: screen(() => import('@/pages/app/AccountReadyPage'), 'AccountReadyPage') },
          { path: 'security/:step?', lazy: screen(() => import('@/flows/security/SecurityFlow'), 'SecurityFlow') },
          { path: 'app/profile/:step?', lazy: screen(() => import('@/flows/profile/BusinessProfileFlow'), 'BusinessProfileFlow') },
          // the list itself is inside the app (TeamPage); add, invited and permissions stay here
          { path: 'app/team/:step', lazy: screen(() => import('@/flows/team/TeamFlow'), 'TeamFlow') },
          { path: 'app/payout/:step?', lazy: screen(() => import('@/flows/payout/PayoutFlow'), 'PayoutFlow') },
          // the list is inside the app; the step-up check before a change stays here
          { path: 'app/sign-in-methods/:step', lazy: screen(() => import('@/flows/signInMethods/SignInMethodsCheck'), 'SignInMethodsCheck') },
          { path: 'app/services/details/:serviceId', lazy: screen(() => import('@/flows/services/ServiceDetailsPage'), 'ServiceDetailsPage') },
          { path: 'app/services/:step', lazy: screen(() => import('@/flows/services/ServiceFlow'), 'ServiceFlow') },
          { path: 'app/locked', lazy: screen(() => import('@/pages/app/staff/LockedPage'), 'LockedPage') },
        ],
      },
      // book a chat. TODO(contact): bookings don't go anywhere until WhatsApp or the backend is approved
      { path: 'contact', lazy: screen(() => import('@/pages/ContactPage'), 'ContactPage') },
      { path: 'terms', lazy: legal('terms') },
      { path: 'privacy', lazy: legal('privacy') },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
], {
  // '/' locally, '/glyfa-web/preview' on GitHub Pages (see vite.config.js)
  basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/',
});
