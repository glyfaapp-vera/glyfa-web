import { useSyncExternalStore } from 'react';
import { createBrowserRouter, Navigate, Outlet } from 'react-router';
import { SecurityFlow } from '@/flows/security/SecurityFlow';
import { UnlockFlow } from '@/flows/security/UnlockFlow';
import { isLocked, onLockChange } from '@/session/lockStore';
import { RecoveryFlow } from '@/flows/recovery/RecoveryFlow';
import { SignInFlow } from '@/flows/signin/SignInFlow';
import { SignUpFlow } from '@/flows/signup/SignUpFlow';
import { BusinessProfileFlow } from '@/flows/profile/BusinessProfileFlow';
import { TeamFlow } from '@/flows/team/TeamFlow';
import { PayoutFlow } from '@/flows/payout/PayoutFlow';
import { CalendarPage } from '@/flows/calendar/CalendarPage';
import { HoursFlow } from '@/flows/calendar/HoursFlow';
import { ServiceFlow } from '@/flows/services/ServiceFlow';
import { BookingPage } from '@/pages/app/staff/BookingPage';
import { LockedPage } from '@/pages/app/staff/LockedPage';
import { MyProfilePage } from '@/pages/app/staff/MyProfilePage';
import { AppShell } from '@/components/app/AppShell';
import { navCopy } from '@/data/homeCopy';
import { AccountReadyPage } from '@/pages/app/AccountReadyPage';
import { ComingSoonPage } from '@/pages/app/ComingSoonPage';
import { HomePage } from '@/pages/app/HomePage';
import { MorePage } from '@/pages/app/MorePage';
import { ErrorPage } from '@/pages/ErrorPage';
import { LegalPage } from '@/pages/LegalPage';
import { LandingPage } from '@/pages/landing/LandingPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { useSession } from '@/session/SessionProvider';

// signed-out users go to /signin, a locked app goes to /unlock first
function RequireSession() {
  const { session } = useSession();
  const locked = useSyncExternalStore(onLockChange, isLocked);
  if (!session) return <Navigate to="/signin" replace />;
  if (locked) return <Navigate to="/unlock" replace />;
  return <Outlet />;
}

// "/" -> /app if signed in, otherwise the landing page
function StartPage() {
  const { session } = useSession();
  return session ? <Navigate to="/app" replace /> : <LandingPage />;
}

// DESIGN-PENDING: unbuilt tabs show a placeholder inside the shell
const PLACEHOLDERS: [string, string][] = [
  ['who-owes', navCopy.whoOwes],
  ['stock', navCopy.stock],
  ['record', navCopy.record],
  ['booking-link', 'Booking link'],
  ['customers', 'Customers and contacts'],
  ['payout-phone', 'Change phone number'],
  ['share-record', 'Share your record'],
  ['log-job', 'Log a job'],
  ['add-booking', 'Add booking'],
  ['ask-owner', 'Ask the owner'],
  ['review-bookings', 'Review each booking'],
];

// staff get the locked page for these, even by direct link
const OWNER_ONLY_PLACEHOLDERS = new Set(['who-owes', 'stock', 'record', 'review-bookings', 'booking-link', 'customers', 'payout-phone', 'share-record', 'log-job', 'add-booking']);

export const router = createBrowserRouter([
  {
    // catches render errors from any route below
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <StartPage /> },
      { path: 'signup', element: <Navigate to="/signup/welcome" replace /> },
      { path: 'signup/:step', element: <SignUpFlow /> },
      { path: 'signin/:step?', element: <SignInFlow /> },
      { path: 'recovery', element: <Navigate to="/recovery/lost-number" replace /> },
      { path: 'recovery/:step', element: <RecoveryFlow /> },
      // outside RequireSession: it's where the lock sends you
      { path: 'unlock/:step?', element: <UnlockFlow /> },
      {
        element: <RequireSession />,
        children: [
          {
            path: 'app',
            element: <AppShell />,
            children: [
              { index: true, element: <HomePage /> },
              { path: 'more', element: <MorePage /> },
              { path: 'calendar', element: <CalendarPage /> },
              { path: 'calendar/hours/:step?', element: <HoursFlow /> },
              ...PLACEHOLDERS.map(([path, title]) => ({
                path,
                element: <ComingSoonPage key={path} title={title} ownerOnly={OWNER_ONLY_PLACEHOLDERS.has(path)} />,
              })),
            ],
          },
          { path: 'app/welcome', element: <AccountReadyPage /> },
          { path: 'security/:step?', element: <SecurityFlow /> },
          { path: 'app/profile/:step?', element: <BusinessProfileFlow /> },
          { path: 'app/team/:step?', element: <TeamFlow /> },
          { path: 'app/payout/:step?', element: <PayoutFlow /> },
          { path: 'app/services/:step?', element: <ServiceFlow /> },
          { path: 'app/bookings/:bookingId', element: <BookingPage /> },
          { path: 'app/me', element: <MyProfilePage /> },
          { path: 'app/locked', element: <LockedPage /> },
        ],
      },
      { path: 'terms', element: <LegalPage kind="terms" /> },
      { path: 'privacy', element: <LegalPage kind="privacy" /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
], {
  // '/' locally, '/glyfa-web/preview' on GitHub Pages (see vite.config.js)
  basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/',
});
