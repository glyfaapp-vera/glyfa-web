import { useState } from 'react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import type { AuthProgressProps } from '@/components/auth/AuthProgress';
import { Callout } from '@/components/ui/Callout';
import { AUTH_HERO_RECOVERY_IMAGE_URL } from '@/data/assets';
import { heroCopy, recoveryCopy } from '@/data/authCopy';
import { formatPhoneForDisplay } from '@/lib/phone';
import {
  completeRecovery,
  getRecoveryStatus,
  resubmitProofPhoto,
  sendRecoveryConfirmOtp,
  setMockDecisionOutcome,
  submitRecovery,
  type RecoveryCase,
  type RecoveryResult,
  type RecoveryStatus,
} from '@/services/authApi';
import type { OtpChannel, RecoveryStep } from '@/types/auth';
import { OtpStep } from '../shared/OtpStep';
import { CantGetCodeStep, NewNumberStep, OverviewStep } from './IntroSteps';
import { BackInStep, DecisionStep, MoreProofStep, NotApprovedStep, ReviewStep } from './OutcomeSteps';
import { ProofStep } from './ProofStep';

export interface RecoveryFlowProps {
  /** The number the user can't get codes on (E.164). */
  oldPhone: string;
  /** "Can't get the code?" starts at the choices; "I lost access" / "I changed my number" skip to the overview. */
  startAt: 'cant-get-code' | 'overview';
  /** Back to the code screen the user came from (after asking for a new code, or pressing Back). */
  onReturnToCode: () => void;
  /** Leave recovery without finishing (Back from the first screen, "Go back", "Cancel recovery"). */
  onExit: () => void;
  /** "Talk to us" / "Contact glyfa support". No screen designed yet. */
  onContactSupport: () => void;
  /** "Open my business" after getting back in. */
  onComplete: () => void;
}

/** Position in the 5-dash progress bar, for the steps that show it. */
const PROGRESS_INDEX: Partial<Record<RecoveryStep, number>> = {
  overview: 0,
  'new-number': 1,
  proof: 2,
  'under-review': 3,
  'more-proof': 3,
  'confirm-otp': 4,
};

export function RecoveryFlow({
  oldPhone,
  startAt,
  onReturnToCode,
  onExit,
  onContactSupport,
  onComplete,
}: RecoveryFlowProps) {
  const [step, setStep] = useState<RecoveryStep>(startAt);
  const [newPhoneInput, setNewPhoneInput] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [recoveryCase, setRecoveryCase] = useState<RecoveryCase | null>(null);
  const [moreProofRequest, setMoreProofRequest] =
    useState<Extract<RecoveryStatus, { status: 'needs-more' }> | null>(null);
  const [notApprovedReason, setNotApprovedReason] = useState('');
  const [otpSession, setOtpSession] = useState<{ channel: OtpChannel; resendAt: number } | null>(null);
  const [result, setResult] = useState<RecoveryResult | null>(null);
  // Where Back goes from screens reachable from more than one place.
  const [proofBackTo, setProofBackTo] = useState<RecoveryStep>('new-number');
  const [decisionBackTo, setDecisionBackTo] = useState<RecoveryStep>('back-in');

  const newPhoneDisplay = formatPhoneForDisplay(newPhone);

  async function handleOutcome(outcome: RecoveryStatus['status']) {
    if (!recoveryCase) return;
    if (outcome === 'approved' || outcome === 'not-approved') setMockDecisionOutcome(outcome);

    const status = await getRecoveryStatus(recoveryCase.reference, outcome);
    switch (status.status) {
      case 'needs-more':
        setMoreProofRequest(status);
        setStep('more-proof');
        break;
      case 'approved': {
        const sent = await sendRecoveryConfirmOtp(newPhone);
        setOtpSession({ channel: sent.channel, resendAt: sent.resendAvailableAt });
        setStep('confirm-otp');
        break;
      }
      case 'not-approved':
        setNotApprovedReason(status.reason);
        setStep('not-approved');
        break;
      default:
        break;
    }
  }

  const back: Partial<Record<RecoveryStep, () => void>> = {
    'cant-get-code': onReturnToCode,
    overview: startAt === 'cant-get-code' ? () => setStep('cant-get-code') : onExit,
    'new-number': () => setStep('overview'),
    proof: () => setStep(proofBackTo),
    'decision-log': () => setStep(decisionBackTo),
  };

  const progressIndex = PROGRESS_INDEX[step];
  const progress: AuthProgressProps | undefined =
    progressIndex === undefined ? undefined : { current: progressIndex, total: 5 };

  function renderStep() {
    switch (step) {
      case 'cant-get-code':
        return (
          <CantGetCodeStep
            phone={oldPhone}
            onCodeResent={onReturnToCode}
            onLostNumber={() => setStep('overview')}
          />
        );

      case 'overview':
        return <OverviewStep onStart={() => setStep('new-number')} onGoBack={back.overview ?? onExit} />;

      case 'new-number':
        return (
          <NewNumberStep
            oldPhone={oldPhone}
            initialValue={newPhoneInput}
            onContinue={({ phoneInput, e164 }) => {
              setNewPhoneInput(phoneInput);
              setNewPhone(e164);
              setProofBackTo('new-number');
              setStep('proof');
            }}
          />
        );

      case 'proof':
        return (
          <ProofStep
            onSubmit={async (values) => {
              const submitted = await submitRecovery({ oldPhone, newPhone, ...values });
              setRecoveryCase(submitted);
              setStep('under-review');
            }}
          />
        );

      case 'under-review':
        if (!recoveryCase) return null;
        return (
          <ReviewStep
            recoveryCase={recoveryCase}
            newPhoneDisplay={newPhoneDisplay}
            onAddMore={() => {
              setProofBackTo('under-review');
              setStep('proof');
            }}
            onCancel={onExit}
            onMockOutcome={(outcome) => void handleOutcome(outcome)}
          />
        );

      case 'more-proof':
        if (!moreProofRequest || !recoveryCase) return null;
        return (
          <MoreProofStep
            request={moreProofRequest}
            onContactSupport={onContactSupport}
            onSubmit={async (fileId) => {
              await resubmitProofPhoto(recoveryCase.reference, fileId);
              setStep('under-review');
            }}
          />
        );

      case 'confirm-otp':
        if (!otpSession || !recoveryCase) return null;
        return (
          <OtpStep
            key={otpSession.resendAt}
            e164={newPhone}
            phoneDisplay={newPhoneDisplay}
            initialChannel={otpSession.channel}
            initialResendAt={otpSession.resendAt}
            submitLabel={recoveryCopy.confirm.submit}
            idleNotice={
              <Callout tone="success" title={recoveryCopy.confirm.approved.title}>
                {recoveryCopy.confirm.approved.body}
              </Callout>
            }
            onResend={() => sendRecoveryConfirmOtp(newPhone)}
            onVerified={() => {
              void completeRecovery(recoveryCase.reference).then((completed) => {
                setResult(completed);
                setStep('back-in');
              });
            }}
          />
        );

      case 'back-in':
        if (!result) return null;
        return (
          <BackInStep
            result={result}
            newPhoneDisplay={newPhoneDisplay}
            onOpenBusiness={onComplete}
            onSeeDecision={() => {
              setDecisionBackTo('back-in');
              setStep('decision-log');
            }}
          />
        );

      case 'decision-log':
        if (!recoveryCase) return null;
        return <DecisionStep reference={recoveryCase.reference} />;

      case 'not-approved':
        return (
          <NotApprovedStep
            reason={notApprovedReason}
            onTryAgain={() => {
              setProofBackTo('not-approved');
              setStep('proof');
            }}
            onContactSupport={onContactSupport}
            onSeeDecision={() => {
              setDecisionBackTo('not-approved');
              setStep('decision-log');
            }}
          />
        );

      default: {
        const unhandled: never = step;
        return unhandled;
      }
    }
  }

  return (
    <AuthLayout
      hero={{ ...heroCopy.recovery, imageUrl: AUTH_HERO_RECOVERY_IMAGE_URL }}
      onBack={back[step]}
      progress={progress}
    >
      <div key={step} className="animate-step">
        {renderStep()}
      </div>
    </AuthLayout>
  );
}
