import { useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { TextLink } from '@/components/ui/TextLink';
import { AUTH_HERO_IMAGE_URL } from '@/data/assets';
import { heroCopy, pageCopy } from '@/data/authCopy';

/** PLACEHOLDER Terms / Privacy pages until the real text arrives from legal. */
export function LegalPage({ kind }: { kind: 'terms' | 'privacy' }) {
  const navigate = useNavigate();
  const copy = pageCopy.legal;
  // Opened in a new tab from the sign-up footnote, so there may be no page to go back to.
  const goBack = () => (window.history.length > 1 ? navigate(-1) : window.close());

  return (
    <AuthLayout hero={{ ...heroCopy.main, imageUrl: AUTH_HERO_IMAGE_URL }} onBack={goBack}>
      <AuthHeading title={copy[kind].title} description={copy.comingSoon} />
      <TextLink onClick={goBack}>{copy.back}</TextLink>
    </AuthLayout>
  );
}
