import { useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { AUTH_HERO_IMAGE_URL } from '@/data/assets';
import { heroCopy, pageCopy } from '@/data/authCopy';

const copy = pageCopy.notFound;

/** Shown for any address that doesn't match a screen. */
export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <AuthLayout hero={{ ...heroCopy.main, imageUrl: AUTH_HERO_IMAGE_URL }}>
      <AuthHeading title={copy.title} description={copy.description} documentTitle={copy.documentTitle} />
      <Button fullWidth onClick={() => navigate('/', { replace: true })}>
        {copy.home}
      </Button>
    </AuthLayout>
  );
}
