import { SignUpFlow } from '@/flows/signup/SignUpFlow';

export default function App() {
  // Temporary handlers until sign in, recovery and the dashboard are wired up.
  return (
    <SignUpFlow
      onSwitchToSignIn={() => console.info('TODO: show sign-in flow')}
      onStartRecovery={() => console.info('TODO: show recovery flow')}
      onComplete={() => console.info('TODO: go to the dashboard')}
    />
  );
}
