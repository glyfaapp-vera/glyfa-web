import { isRouteErrorResponse, useRouteError } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { AUTH_HERO_IMAGE_URL } from '@/data/assets';
import { heroCopy, pageCopy } from '@/data/authCopy';
import { NotFoundPage } from './NotFoundPage';

const copy = pageCopy.error;

// so a bad draft can't crash it again after reload. session stays
function clearDrafts() {
  try {
    ['glyfa.signup', 'glyfa.signin', 'glyfa.recovery'].forEach((key) => window.sessionStorage.removeItem(key));
  } catch {
    // storage blocked, nothing to clear
  }
}

// Route errorElement. Uses hard reloads/navigation since app state may be broken.
export function ErrorPage() {
  const error = useRouteError();

  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;

  // TODO: report to an error tracker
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
            // BASE_URL so it stays inside the site on GitHub Pages
            window.location.assign(import.meta.env.BASE_URL);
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
