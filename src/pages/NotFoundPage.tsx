import { Link, useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { GlassStar } from '@/components/effects/GlassStar';
import { Button } from '@/components/ui/Button';
import { GLYFA_WORDMARK_URL } from '@/data/assets';
import { LANDING_STATE } from '@/lib/landingLink';
import { pageCopy } from '@/data/authCopy';

const copy = pageCopy.notFound;

// embedded: inside the app shell, which already has a header
export function NotFoundPage({ embedded = false }: { embedded?: boolean }) {
  const navigate = useNavigate();

  const content = (
    <div className="flex flex-1 flex-col lg:grid lg:flex-none lg:grid-cols-2 lg:items-center lg:gap-12">
      <GlassStar className="mx-auto aspect-square w-full max-w-[280px] lg:order-2 lg:max-w-[520px]" />
      <div className="flex flex-1 flex-col max-lg:mt-4 lg:order-1 lg:flex-none">
        <AuthHeading title={copy.title} description={copy.description} documentTitle={copy.documentTitle} />
        <Button fullWidth className="max-lg:mt-auto lg:w-auto lg:min-w-[220px] lg:self-start" onClick={() => navigate('/', { replace: true })}>
          {copy.home}
        </Button>
      </div>
    </div>
  );

  if (embedded) return content;

  return (
    <div className="flex min-h-dvh flex-col bg-white px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:px-12 lg:py-8">
      <Link to="/" state={LANDING_STATE} className="self-start rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2">
        <img src={GLYFA_WORDMARK_URL} alt="glyfa" className="h-6 w-auto lg:h-7" />
      </Link>
      <main className="mx-auto flex w-full max-w-[1080px] flex-1 flex-col pt-6 lg:justify-center lg:pt-0">{content}</main>
    </div>
  );
}
