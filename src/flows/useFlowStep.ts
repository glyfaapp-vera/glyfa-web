import { useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router';

/**
 * Reads the current step of a flow from the URL (/signup/:step) and navigates between
 * steps. Each step gets its own address, so refresh and the browser's Back button work.
 *
 * `slugs` maps each step to its URL segment. An empty segment means the flow's base URL
 * (e.g. sign in's first screen is /signin, not /signin/phone).
 */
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

  /**
   * Go to a step. Use `replace` after one-way actions (a code that was just used, an
   * account just created) so the browser's Back button skips the screen behind it.
   */
  const goTo = useCallback(
    (target: Step, options: { replace?: boolean } = {}) => navigate(pathFor(target), options),
    [navigate, pathFor],
  );

  return { step, goTo, pathFor };
}
