import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';

export function LoadFailed({ message, retryLabel, onRetry }: { message: string; retryLabel: string; onRetry: () => void }) {
  return (
    <>
      <Callout tone="error" live>
        {message}
      </Callout>
      <Button variant="outline" fullWidth className="mt-4 lg:w-auto lg:self-start" onClick={onRetry}>
        {retryLabel}
      </Button>
    </>
  );
}
