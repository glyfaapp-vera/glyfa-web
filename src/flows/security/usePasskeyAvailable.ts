import { useEffect, useState } from 'react';
import { platformPasskeyAvailable } from '@/lib/passkey';
import { mockSecurityControls } from '@/services/securityApi';

/** null while checking. with the mock, the "Dev only" switch can pretend there's a reader */
export function usePasskeyAvailable(): boolean | null {
  const [available, setAvailable] = useState<boolean | null>(null);
  useEffect(() => {
    let cancelled = false;
    void platformPasskeyAvailable().then((result) => {
      if (!cancelled) setAvailable(result || Boolean(mockSecurityControls?.getPretendPasskey()));
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return available;
}
