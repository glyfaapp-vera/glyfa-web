import { createBrowserRouter, Navigate, Outlet } from 'react-router';
import { RecoveryFlow } from '@/flows/recovery/RecoveryFlow';
import { SignInFlow } from '@/flows/signin/SignInFlow';
import { SignUpFlow } from '@/flows/signup/SignUpFlow';
import { BusinessProfileFlow } from '@/flows/profile/BusinessProfileFlow';
import { AppHomePage } from '@/pages/AppHomePage';
import { ErrorPage } from '@/pages/ErrorPage';
import { LegalPage } from '@/pages/LegalPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { useSession } from '@/session/SessionProvider';

// signed-out users get sent to /signin
function RequireSession() {
  const { session } = useSession();
  return session ? <Outlet /> : <Navigate to="/signin" replace />;
}

// "/" -> /app if signed in, otherwise the welcome screen
function StartRedirect() {
  const { session } = useSession();
  return <Navigate to={session ? '/app' : '/signup/welcome'} replace />;
}

/**
 * Routes:
 *  /signup/:step    welcome, phone, code, about, business, ready
 *  /signin/:step?   (phone), code, welcome-back, devices
 *  /recovery/:step  cant-get-code, lost-number, new-number, proof, review,
 *                   more-proof, confirm, back-in, decision, not-approved
 *  /app             dashboard (placeholder, signed in only)
 *  /app/profile/:step?  business profile: (overview), name, trade, location, hours,
 *                   logo, review, saved, history
 *  /terms, /privacy placeholders
 */
export const router = createBrowserRouter([
  {
    // catches render errors from any route below
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <StartRedirect /> },
      { path: 'signup', element: <Navigate to="/signup/welcome" replace /> },
      { path: 'signup/:step', element: <SignUpFlow /> },
      { path: 'signin/:step?', element: <SignInFlow /> },
      { path: 'recovery', element: <Navigate to="/recovery/lost-number" replace /> },
      { path: 'recovery/:step', element: <RecoveryFlow /> },
      {
        element: <RequireSession />,
        children: [
          { path: 'app', element: <AppHomePage /> },
          { path: 'app/profile/:step?', element: <BusinessProfileFlow /> },
        ],
      },
      { path: 'terms', element: <LegalPage kind="terms" /> },
      { path: 'privacy', element: <LegalPage kind="privacy" /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
