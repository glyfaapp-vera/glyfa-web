import { useState } from 'react';
import { RecoveryFlow } from '@/flows/recovery/RecoveryFlow';
import { SignInFlow } from '@/flows/signin/SignInFlow';
import { SignUpFlow } from '@/flows/signup/SignUpFlow';
import { LanguageProvider } from '@/i18n/language';
import type { RecoveryEntry } from '@/types/auth';

type MainFlow = 'signup' | 'signin';

export default function App() {
  const [flow, setFlow] = useState<MainFlow>('signup');
  // Changing the key restarts a flow from its first screen when you switch to it.
  const [flowKey, setFlowKey] = useState(0);
  // Recovery opens on top of sign up / sign in. That flow stays mounted (hidden), so
  // "Back" or "Try WhatsApp again" returns to the same code screen, not the start.
  const [recovery, setRecovery] = useState<RecoveryEntry | null>(null);

  function goTo(next: MainFlow) {
    setRecovery(null);
    setFlow(next);
    setFlowKey((key) => key + 1);
  }

  // Temporary until these screens exist.
  const openDashboard = () => console.info('TODO: go to the dashboard');
  const contactSupport = () => console.info('TODO: contact support (no screen designed yet)');

  return (
    <LanguageProvider>
      <div hidden={recovery !== null}>
        {flow === 'signin' ? (
          <SignInFlow
            key={flowKey}
            onBack={() => goTo('signup')}
            onCreateAccount={() => goTo('signup')}
            onStartRecovery={setRecovery}
            onComplete={openDashboard}
          />
        ) : (
          <SignUpFlow
            key={flowKey}
            onSwitchToSignIn={() => goTo('signin')}
            onStartRecovery={setRecovery}
            onComplete={openDashboard}
          />
        )}
      </div>

      {recovery && (
        <RecoveryFlow
          oldPhone={recovery.phone}
          startAt={recovery.startAt}
          onReturnToCode={() => setRecovery(null)}
          onExit={() => setRecovery(null)}
          onContactSupport={contactSupport}
          onComplete={openDashboard}
        />
      )}
    </LanguageProvider>
  );
}
