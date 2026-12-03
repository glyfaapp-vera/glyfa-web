import { useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router';

// step lives in the URL so refresh and Back work. empty slug is the base path
export function useFlowStep<Step extends string>(basePath: string, slugs: Record<Step, string>) {
  const { step: segment = '' } = useParams();
  const navigate = useNavigate();

  const step = useMemo(() => {
    const match = (Object.entries(slugs) as [Step, string][]).find(([, slug]) => slug === segment);
    return match?.[0] ?? null; // null -> 404
  }, [segment, slugs]);

  const pathFor = useCallback(
    (target: Step) => (slugs[target] ? `${basePath}/${slugs[target]}` : basePath),
    [basePath, slugs],
  );

  /** use after one-way actions so Back skips them */
  const goTo = useCallback(
    (target: Step, options: { replace?: boolean } = {}) => navigate(pathFor(target), options),
    [navigate, pathFor],
  );

  return { step, goTo, pathFor };
}
