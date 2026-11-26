import { useState } from 'react';
import { SignInFlow } from '@/flows/signin/SignInFlow';
import { SignUpFlow } from '@/flows/signup/SignUpFlow';
import type { FlowName } from '@/types/auth';

export default function App() {
  const [flow, setFlow] = useState<FlowName>('signup');
  // Changing the key restarts a flow from its first screen when you switch to it.
  const [flowKey, setFlowKey] = useState(0);

  function goTo(next: FlowName) {
    setFlow(next);
    setFlowKey((key) => key + 1);
  }

  // Temporary until recovery and the dashboard exist.
  const startRecovery = () => console.info('TODO: show recovery flow');
  const openDashboard = () => console.info('TODO: go to the dashboard');

  if (flow === 'signin') {
    return (
      <SignInFlow
        key={flowKey}
        onBack={() => goTo('signup')}
        onCreateAccount={() => goTo('signup')}
        onStartRecovery={startRecovery}
        onComplete={openDashboard}
      />
    );
  }

  return (
    <SignUpFlow
      key={flowKey}
      onSwitchToSignIn={() => goTo('signin')}
      onStartRecovery={startRecovery}
      onComplete={openDashboard}
    />
  );
}
