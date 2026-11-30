import { useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router';

/** Step lives in the URL so refresh and browser Back work. An empty slug is the base path (/signin). */
export function useFlowStep<Step extends string>(basePath: string, slugs: Record<Step, string>) {
  const { step: segment = '' } = useParams();
  const navigate = useNavigate();

  const step = useMemo(() => {
    const match = (Object.entries(slugs) as [Step, string][]).find(([, slug]) => slug === segment);
    return match?.[0] ?? null; // null = unknown address → show the 404 page
  }, [segment, slugs]);

  const pathFor = useCallback(
    (target: Step) => (slugs[target] ? `${basePath}/${slugs[target]}` : basePath),
    [basePath, slugs],
  );

  /** Use `replace` after one-way actions (used code, created account) so Back skips them. */
  const goTo = useCallback(
    (target: Step, options: { replace?: boolean } = {}) => navigate(pathFor(target), options),
    [navigate, pathFor],
  );

  return { step, goTo, pathFor };
}
