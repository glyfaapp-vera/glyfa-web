import { Navigate, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { VisitView, type VisitViewName } from './VisitView';

const VIEWS: readonly VisitViewName[] = ['details', 'move', 'next', 'sent', 'messages'];

// /app/calendar/visit/:visitId/:view? on phones (M-18, M-19). desktop opens the same view in the calendar's panel
export function VisitPage() {
  const { business } = useAppData();
  const { visitId = '', view = 'details' } = useParams();
  const navigate = useNavigate();
  if (business.viewer.role === 'staff') return <Navigate to={`/app/bookings/${visitId}`} replace />;
  if (!(VIEWS as readonly string[]).includes(view)) return <Navigate to={`/app/calendar/visit/${visitId}`} replace />;
  const base = `/app/calendar/visit/${visitId}`;
  return (
    <VisitView
      key={visitId}
      id={visitId}
      view={view as VisitViewName}
      layout="page"
      go={(next, options) => navigate(next === 'details' ? base : `${base}/${next}`, options)}
      onClose={() => navigate('/app/calendar')}
    />
  );
}
