import { createBrowserRouter, Navigate, Outlet } from 'react-router';
import { RecoveryFlow } from '@/flows/recovery/RecoveryFlow';
import { SignInFlow } from '@/flows/signin/SignInFlow';
import { SignUpFlow } from '@/flows/signup/SignUpFlow';
import { AppHomePage } from '@/pages/AppHomePage';
import { ErrorPage } from '@/pages/ErrorPage';
import { LegalPage } from '@/pages/LegalPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { useSession } from '@/session/SessionProvider';

/** Pages that need an account. Signed-out visitors go to sign in. */
function RequireSession() {
  const { session } = useSession();
  return session ? <Outlet /> : <Navigate to="/signin" replace />;
}

/** "/" sends signed-in users to the app, everyone else to the welcome screen. */
function StartRedirect() {
  const { session } = useSession();
  return <Navigate to={session ? '/app' : '/signup/welcome'} replace />;
}

/**
 * Every address in the app.
 *  /signup/:step    welcome, phone, code, about, business, ready
 *  /signin/:step?   (phone), code, welcome-back, devices
 *  /recovery/:step  cant-get-code, lost-number, new-number, proof, review,
 *                   more-proof, confirm, back-in, decision, not-approved
 *  /app             dashboard (placeholder, needs an account)
 *  /terms, /privacy placeholders
 */
export const router = createBrowserRouter([
  {
    // Catches crashes in any screen below and shows the error page instead of a blank screen.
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
        children: [{ path: 'app', element: <AppHomePage /> }],
      },
      { path: 'terms', element: <LegalPage kind="terms" /> },
      { path: 'privacy', element: <LegalPage kind="privacy" /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
