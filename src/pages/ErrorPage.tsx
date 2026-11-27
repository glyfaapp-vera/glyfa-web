import { isRouteErrorResponse, useRouteError } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { AUTH_HERO_IMAGE_URL } from '@/data/assets';
import { heroCopy, pageCopy } from '@/data/authCopy';
import { NotFoundPage } from './NotFoundPage';

const copy = pageCopy.error;

/**
 * Clears saved flow drafts (phone, form answers) so a corrupted draft can't crash the
 * page again after reloading. The signed-in session is kept.
 */
function clearDrafts() {
  try {
    ['glyfa.signup', 'glyfa.signin', 'glyfa.recovery'].forEach((key) => window.sessionStorage.removeItem(key));
  } catch {
    // Storage blocked: nothing saved to clear.
  }
}

/**
 * Shown when a screen crashes, instead of a blank page. React Router catches the error
 * and renders this. Uses plain links/reloads so it works even if app state is broken.
 */
export function ErrorPage() {
  const error = useRouteError();

  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;

  // Visible in the browser console for debugging. Send to an error tracker here later.
  console.error(error);

  return (
    <AuthLayout hero={{ ...heroCopy.main, imageUrl: AUTH_HERO_IMAGE_URL }}>
      <AuthHeading title={copy.title} description={copy.description} documentTitle={copy.documentTitle} />
      <div className="flex flex-col gap-3">
        <Button
          fullWidth
          onClick={() => {
            clearDrafts();
            window.location.reload();
          }}
        >
          {copy.reload}
        </Button>
        <Button
          variant="outline"
          fullWidth
          onClick={() => {
            clearDrafts();
            window.location.assign('/');
          }}
        >
          {copy.home}
        </Button>
      </div>
      {import.meta.env.DEV && error instanceof Error && (
        <pre className="mt-6 max-h-48 overflow-auto rounded-[10px] bg-[#f2f4f7] p-3 text-[11px] text-[#b42318]">
          {error.message}
        </pre>
      )}
    </AuthLayout>
  );
}
