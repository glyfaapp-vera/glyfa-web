import { useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { AuthLayout } from '@/components/auth/AuthLayout';
import type { AuthProgressProps } from '@/components/auth/AuthProgress';
import { Callout } from '@/components/ui/Callout';
import { useToast } from '@/components/ui/Toast';
import { AUTH_HERO_RECOVERY_IMAGE_URL } from '@/data/assets';
import { heroCopy, recoveryCopy, toastCopy } from '@/data/authCopy';
import { usePersistentState } from '@/hooks/usePersistentState';
import { formatPhoneForDisplay } from '@/lib/phone';
import { NotFoundPage } from '@/pages/NotFoundPage';
import {
  authApi,
  mockControls,
  type RecoveryCase,
  type RecoveryResult,
  type RecoveryStatus,
} from '@/services/authApi';
import { useSession } from '@/session/SessionProvider';
import type { OtpChannel, RecoveryEntry, RecoveryStep } from '@/types/auth';
import { OtpStep } from '../shared/OtpStep';
import { useFlowStep } from '../useFlowStep';
import { CantGetCodeStep, NewNumberStep, OverviewStep } from './IntroSteps';
import { BackInStep, DecisionStep, MoreProofStep, NotApprovedStep, ReviewStep } from './OutcomeSteps';
import { ProofStep } from './ProofStep';
import { RECOVERY_DRAFT_KEY } from './startRecovery';

/** Address of each step: /recovery/lost-number, /recovery/proof, … */
const SLUGS: Record<RecoveryStep, string> = {
  'cant-get-code': 'cant-get-code',
  overview: 'lost-number',
  'new-number': 'new-number',
  proof: 'proof',
  'under-review': 'review',
  'more-proof': 'more-proof',
  'confirm-otp': 'confirm',
  'back-in': 'back-in',
  'decision-log': 'decision',
  'not-approved': 'not-approved',
};

/** Position in the 5-dash progress bar, for the steps that show it. */
const PROGRESS_INDEX: Partial<Record<RecoveryStep, number>> = {
  overview: 0,
  'new-number': 1,
  proof: 2,
  'under-review': 3,
  'more-proof': 3,
  'confirm-otp': 4,
};

/** How often to ask the backend about a case under review (real API only). */
const STATUS_POLL_MS = 30_000;

interface RecoveryDraft {
  /** Set by prepareRecovery() before navigating here. */
  entry: RecoveryEntry | null;
  newPhoneInput: string;
  newPhone: string;
  recoveryCase: RecoveryCase | null;
  moreProofRequest: Extract<RecoveryStatus, { status: 'needs-more' }> | null;
  notApprovedReason: string;
  otpSession: { channel: OtpChannel; resendAt: number } | null;
  result: RecoveryResult | null;
  /** Where Back goes from screens reachable from more than one place. */
  proofBackTo: RecoveryStep;
  decisionBackTo: RecoveryStep;
}

const EMPTY_DRAFT: RecoveryDraft = {
  entry: null,
  newPhoneInput: '',
  newPhone: '',
  recoveryCase: null,
  moreProofRequest: null,
  notApprovedReason: '',
  otpSession: null,
  result: null,
  proofBackTo: 'new-number',
  decisionBackTo: 'back-in',
};

export function RecoveryFlow() {
  const navigate = useNavigate();
  const { startSession } = useSession();
  const toast = useToast();
  const { step, goTo, pathFor } = useFlowStep('/recovery', SLUGS);
  const [stored, setDraft, clearDraft] = usePersistentState<RecoveryDraft>(RECOVERY_DRAFT_KEY, EMPTY_DRAFT);
  // prepareRecovery() saves only { entry }; fill in the rest.
  const draft: RecoveryDraft = { ...EMPTY_DRAFT, ...stored };
  const update = (patch: Partial<RecoveryDraft>) => setDraft((previous) => ({ ...EMPTY_DRAFT, ...previous, ...patch }));

  const reference = draft.recoveryCase?.reference;

  // Real API: while under review, check the case now and then. The mock uses the
  // "Mock API only" buttons instead.
  useEffect(() => {
    if (step !== 'under-review' || !reference || mockControls) return;
    const check = () => void handleStatus(reference);
    check();
    const timer = window.setInterval(check, STATUS_POLL_MS);
    return () => window.clearInterval(timer);
    // handleStatus only uses stable setters and the reference.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, reference]);

  if (step === null) return <NotFoundPage />;

  const entry = draft.entry;
  // Recovery always starts from a code screen; without one, go to sign in.
  if (!entry) return <Navigate to="/signin" replace />;

  const fallback = missingRequirement(step, draft);
  if (fallback) return <Navigate to={pathFor(fallback)} replace />;

  const newPhoneDisplay = formatPhoneForDisplay(draft.newPhone);
  const returnToCode = () => navigate(entry.returnTo);

  async function handleStatus(caseReference: string) {
    const status = await authApi.getRecoveryStatus(caseReference);
    switch (status.status) {
      case 'needs-more':
        update({ moreProofRequest: status });
        goTo('more-proof');
        break;
      case 'approved': {
        const sent = await authApi.sendRecoveryConfirmOtp(caseReference, draft.newPhone);
        update({ otpSession: { channel: sent.channel, resendAt: sent.resendAvailableAt } });
        goTo('confirm-otp', { replace: true });
        break;
      }
      case 'not-approved':
        update({ notApprovedReason: status.reason });
        goTo('not-approved', { replace: true });
        break;
      default:
        break;
    }
  }

  const back: Partial<Record<RecoveryStep, () => void>> = {
    'cant-get-code': returnToCode,
    overview: entry.startAt === 'cant-get-code' ? () => goTo('cant-get-code') : returnToCode,
    'new-number': () => goTo('overview'),
    proof: () => goTo(draft.proofBackTo),
    'decision-log': () => goTo(draft.decisionBackTo),
  };

  const progressIndex = PROGRESS_INDEX[step];
  const progress: AuthProgressProps | undefined =
    progressIndex === undefined ? undefined : { current: progressIndex, total: 5 };

  function renderStep(current: RecoveryStep) {
    switch (current) {
      case 'cant-get-code':
        return (
          <CantGetCodeStep phone={entry!.phone} onCodeResent={returnToCode} onLostNumber={() => goTo('overview')} />
        );

      case 'overview':
        return <OverviewStep onStart={() => goTo('new-number')} onGoBack={back.overview ?? returnToCode} />;

      case 'new-number':
        return (
          <NewNumberStep
            oldPhone={entry!.phone}
            initialValue={draft.newPhoneInput}
            onContinue={({ phoneInput, e164 }) => {
              update({ newPhoneInput: phoneInput, newPhone: e164, proofBackTo: 'new-number' });
              goTo('proof');
            }}
          />
        );

      case 'proof':
        return (
          <ProofStep
            onSubmit={async (values) => {
              const submitted = await authApi.submitRecovery({
                oldPhone: entry!.phone,
                newPhone: draft.newPhone,
                ...values,
              });
              update({ recoveryCase: submitted });
              goTo('under-review', { replace: true });
            }}
          />
        );

      case 'under-review':
        return (
          <ReviewStep
            recoveryCase={draft.recoveryCase!}
            newPhoneDisplay={newPhoneDisplay}
            onAddMore={() => {
              update({ proofBackTo: 'under-review' });
              goTo('proof');
            }}
            onCancel={() => {
              void authApi.cancelRecovery(draft.recoveryCase!.reference).catch(() => undefined);
              clearDraft();
              toast({ tone: 'info', ...toastCopy.recoveryCancelled });
              navigate('/signin', { replace: true });
            }}
            onMockOutcome={
              mockControls
                ? (outcome) => {
                    mockControls?.setNextRecoveryOutcome(outcome);
                    void handleStatus(draft.recoveryCase!.reference);
                  }
                : undefined
            }
          />
        );

      case 'more-proof':
        return (
          <MoreProofStep
            request={draft.moreProofRequest!}
            onContactSupport={() => console.info('TODO: contact support (no screen designed yet)')}
            onSubmit={async (fileId) => {
              await authApi.resubmitProofPhoto(draft.recoveryCase!.reference, fileId);
              toast(toastCopy.photoSent);
              goTo('under-review', { replace: true });
            }}
          />
        );

      case 'confirm-otp': {
        const otpSession = draft.otpSession!;
        const caseReference = draft.recoveryCase!.reference;
        return (
          <OtpStep
            key={otpSession.resendAt}
            e164={draft.newPhone}
            phoneDisplay={newPhoneDisplay}
            initialChannel={otpSession.channel}
            initialResendAt={otpSession.resendAt}
            submitLabel={recoveryCopy.confirm.submit}
            idleNotice={
              <Callout tone="success" title={recoveryCopy.confirm.approved.title}>
                {recoveryCopy.confirm.approved.body}
              </Callout>
            }
            onResend={() => authApi.sendRecoveryConfirmOtp(caseReference, draft.newPhone)}
            onVerified={async (verificationToken) => {
              const { session, result } = await authApi.completeRecovery(caseReference, verificationToken);
              update({ result, otpSession: null });
              startSession(session);
              goTo('back-in', { replace: true });
            }}
          />
        );
      }

      case 'back-in':
        return (
          <BackInStep
            result={draft.result!}
            newPhoneDisplay={newPhoneDisplay}
            onOpenBusiness={() => {
              clearDraft();
              navigate('/app', { replace: true });
            }}
            onSeeDecision={() => {
              update({ decisionBackTo: 'back-in' });
              goTo('decision-log');
            }}
          />
        );

      case 'decision-log':
        return <DecisionStep reference={draft.recoveryCase!.reference} />;

      case 'not-approved':
        return (
          <NotApprovedStep
            reason={draft.notApprovedReason}
            onTryAgain={() => {
              update({ proofBackTo: 'not-approved' });
              goTo('proof');
            }}
            onContactSupport={() => console.info('TODO: contact support (no screen designed yet)')}
            onSeeDecision={() => {
              update({ decisionBackTo: 'not-approved' });
              goTo('decision-log');
            }}
          />
        );

      default: {
        const unhandled: never = current;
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
        {renderStep(step)}
      </div>
    </AuthLayout>
  );
}

/** The step to send the user to if `step` is missing data, or null if it can be shown. */
function missingRequirement(step: RecoveryStep, draft: RecoveryDraft): RecoveryStep | null {
  const hasCase = Boolean(draft.recoveryCase);
  // Recovery finished: every earlier step now leads to "You are back in".
  if (draft.result && step !== 'back-in' && step !== 'decision-log') return 'back-in';
  switch (step) {
    case 'proof':
      return draft.newPhone ? null : 'new-number';
    case 'under-review':
      return hasCase ? null : 'overview';
    case 'more-proof':
      return hasCase && draft.moreProofRequest ? null : hasCase ? 'under-review' : 'overview';
    case 'confirm-otp':
      return hasCase && draft.otpSession ? null : hasCase ? 'under-review' : 'overview';
    case 'back-in':
      return draft.result ? null : 'overview';
    case 'decision-log':
      return hasCase ? null : 'overview';
    case 'not-approved':
      return hasCase && draft.notApprovedReason ? null : 'overview';
    default:
      return null;
  }
}
