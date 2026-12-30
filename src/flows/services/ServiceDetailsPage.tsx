import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { ListRowsSkeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { SERVICES_HERO_IMAGE_URL } from '@/data/assets';
import { serviceCopy, servicesHeroCopy } from '@/data/serviceCopy';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AuthApiError } from '@/services/authTypes';
import { EMPTY_DETAILS, serviceApi, type ServiceDetails } from '@/services/serviceApi';
import { LoadFailed } from '../customers/LoadFailed';
import { DetailsStep } from './DetailsStep';

// /app/services/details/:serviceId — M-10.2b from the X-06 menu, for a service already saved
export function ServiceDetailsPage() {
  const { serviceId = '' } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [details, setDetails] = useState<ServiceDetails | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed' | 'missing'>('loading');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const back = () => navigate('/app/services');

  useEffect(() => {
    let current = true;
    setState('loading');
    serviceApi.getService(serviceId).then(
      (service) => {
        if (!current) return;
        setDetails(service.details ?? EMPTY_DETAILS);
        setState('ready');
      },
      (failure) => current && setState(failure instanceof AuthApiError && failure.code === 'not-found' ? 'missing' : 'failed'),
    );
    return () => {
      current = false;
    };
  }, [serviceId]);

  async function save() {
    if (!details) return;
    setSaving(true);
    setError(null);
    try {
      await serviceApi.saveDetails(serviceId, details);
      toast({ tone: 'success', title: serviceCopy.details.saved });
      back();
    } catch (failure) {
      setError(requestErrorMessage(failure));
      setSaving(false);
    }
  }

  if (state === 'missing') return <NotFoundPage />;
  return (
    <AuthLayout hero={{ ...servicesHeroCopy, imageUrl: SERVICES_HERO_IMAGE_URL }} onBack={back} spacing="compact" pinActions>
      <div className="animate-step max-lg:flex max-lg:flex-1 max-lg:flex-col">
        {state === 'failed' ? (
          <LoadFailed message={serviceCopy.details.loadFailed} retryLabel={serviceCopy.details.retry} onRetry={() => navigate(0)} />
        ) : details ? (
          <DetailsStep details={details} onChange={setDetails} editing primaryLabel={serviceCopy.details.save} busy={saving} error={error} onPrimary={() => void save()} onCancel={back} />
        ) : (
          <ListRowsSkeleton rows={3} withPill={false} />
        )}
      </div>
    </AuthLayout>
  );
}
