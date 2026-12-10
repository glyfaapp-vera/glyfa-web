import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { ConfettiCannon } from '@/components/effects/ConfettiCannon';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ListRow } from '@/components/ui/ListRow';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { signUpCopy } from '@/data/authCopy';
import { STAFF_SIGNIN_HERO_IMAGE_URL } from '@/data/assets';
import { staffHeroCopy, staffJoinCopy } from '@/data/staffSignInCopy';
import { usePersistentState } from '@/hooks/usePersistentState';
import { checkNigerianPhone, maskPhoneForDisplay } from '@/lib/phone';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AuthApiError, WHATSAPP_CODES, type SendOtpResult } from '@/services/authApi';
import { teamApi, type StaffInvite } from '@/services/teamApi';
import { useSession } from '@/session/SessionProvider';
import type { OtpChannel } from '@/types/auth';
import { OtpStep, type OtpStepText } from '../shared/OtpStep';
import { StepActions, stepRootClass } from '../shared/StepActions';
import { useFlowStep } from '../useFlowStep';
import { FaceIdStep } from './FaceIdStep';

type JoinStep = 'invite' | 'number' | 'code' | 'face-id';

const SLUGS: Record<JoinStep, string> = {
  invite: '',
  number: 'number',
  code: 'code',
  'face-id': 'face-id',
};

const DRAFT_KEY = 'glyfa.join';

interface JoinDraft {
  invitationId: string;
  phoneInput: string;
  e164: string;
  otpSession: { channel: OtpChannel; resendAt: number } | null;
}

const EMPTY_DRAFT: JoinDraft = { invitationId: '', phoneInput: '', e164: '', otpSession: null };

type InviteLoad = { status: 'loading' } | { status: 'ready'; invite: StaffInvite } | { status: 'not-found' } | { status: 'failed' };

const copy = staffJoinCopy;

const codeText: OtpStepText = {
  title: copy.code.title,
  description: (channel) => (channel === 'sms' || !WHATSAPP_CODES ? copy.code.descriptionSms : copy.code.description),
  idleHelper: '',
  wrong: copy.code.wrong,
  resend: copy.code.resend,
  resendAfterWrong: copy.code.newCode,
};

// M-32: the link in a staff invite opens this. they prove the number the owner added, get
// signed in on this phone, and are offered Face ID. TODO(backend): on the mock only, see teamReal
export function StaffJoinFlow() {
  const navigate = useNavigate();
  const { invitationId = '' } = useParams();
  const { step, goTo, pathFor } = useFlowStep(`/join/${invitationId}`, SLUGS);
  const { session, startSession } = useSession();
  const [stored, setDraft, clearDraft] = usePersistentState<JoinDraft>(DRAFT_KEY, EMPTY_DRAFT);
  // a draft from another invite doesn't carry over
  const draft = stored.invitationId === invitationId ? stored : { ...EMPTY_DRAFT, invitationId };
  const [load, setLoad] = useState<InviteLoad>({ status: 'loading' });
  // set as the code is accepted: the session starts a moment before the page moves to Face ID
  const [joined, setJoined] = useState(false);

  const fetchInvite = useCallback(async () => {
    setLoad({ status: 'loading' });
    try {
      setLoad({ status: 'ready', invite: await teamApi.getInvite(invitationId) });
    } catch (error) {
      setLoad({ status: error instanceof AuthApiError && error.code === 'not-found' ? 'not-found' : 'failed' });
    }
  }, [invitationId]);

  useEffect(() => {
    void fetchInvite();
  }, [fetchInvite]);

  const hero = useMemo(() => ({ ...staffHeroCopy, imageUrl: STAFF_SIGNIN_HERO_IMAGE_URL }), []);

  if (step === null) return <NotFoundPage />;
  // already signed in: the invite has nothing left to do, except the Face ID offer right after joining
  if (session && step !== 'face-id' && !joined) return <Navigate to="/app" replace />;
  if (!session && step === 'face-id') return <Navigate to={pathFor('invite')} replace />;
  if (step === 'code' && (!draft.otpSession || !draft.e164)) return <Navigate to={pathFor('number')} replace />;

  const invite = load.status === 'ready' ? load.invite : null;
  const ownerName = invite?.ownerName ?? '';

  let content;
  switch (step) {
    case 'invite':
      content = <InviteStep load={load} onRetry={() => void fetchInvite()} onContinue={() => goTo('number')} onNotMe={() => navigate('/')} />;
      break;
    case 'number':
      content = invite ? (
        <NumberStep
          invitationId={invitationId}
          ownerName={ownerName}
          initialValue={draft.phoneInput}
          onCodeSent={({ phoneInput, e164, result }) => {
            setDraft({ invitationId, phoneInput, e164, otpSession: { channel: result.channel, resendAt: result.resendAvailableAt } });
            goTo('code');
          }}
        />
      ) : load.status === 'loading' ? (
        <ListRowsSkeleton rows={1} withPill={false} />
      ) : (
        <Navigate to={pathFor('invite')} replace />
      );
      break;
    case 'code': {
      const otpSession = draft.otpSession!;
      content = (
        <OtpStep
          key={otpSession.resendAt}
          phoneDisplay={maskPhoneForDisplay(draft.e164)}
          initialChannel={otpSession.channel}
          initialResendAt={otpSession.resendAt}
          submitLabel={copy.code.submit}
          text={{ ...codeText, idleHelper: copy.code.sentTo(maskPhoneForDisplay(draft.e164)) }}
          onResend={() => teamApi.sendJoinCode({ invitationId, phone: draft.e164, channel: 'sms' })}
          verify={(code) => teamApi.joinWithCode({ invitationId, phone: draft.e164, code })}
          onVerified={({ session: newSession }) => {
            setJoined(true);
            startSession(newSession);
            // replace so Back doesn't return to a used code
            goTo('face-id', { replace: true });
          }}
        />
      );
      break;
    }
    case 'face-id':
      content = (
        <FaceIdStep
          onDone={() => {
            clearDraft();
            navigate('/app', { replace: true });
          }}
        />
      );
      break;
    default: {
      const unhandled: never = step;
      content = unhandled;
    }
  }

  const back: Record<JoinStep, (() => void) | undefined> = {
    invite: undefined,
    number: () => goTo('invite'),
    code: () => goTo('number'),
    'face-id': undefined,
  };

  return (
    <>
      {/* just joined: same celebration as the owner's Account ready. outside the layout, whose
          animated wrappers would trap the confetti */}
      {joined && step === 'face-id' && <ConfettiCannon fireOnMount />}
      <AuthLayout hero={hero} onBack={back[step]} spacing="compact" pinActions>
        <div key={step} className="animate-step max-lg:flex max-lg:flex-1 max-lg:flex-col">
          {content}
        </div>
      </AuthLayout>
    </>
  );
}

function InviteStep({
  load,
  onRetry,
  onContinue,
  onNotMe,
}: {
  load: InviteLoad;
  onRetry: () => void;
  onContinue: () => void;
  onNotMe: () => void;
}) {
  const { showSkeleton, showContent } = useSkeletonTiming(load.status === 'loading');

  if (load.status === 'not-found') {
    return (
      <div className={stepRootClass}>
        <AuthHeading title={copy.invite.notFoundTitle} description={copy.invite.notFoundBody} />
        <StepActions>
          <Button variant="outline" fullWidth onClick={onNotMe}>
            {copy.invite.notMe}
          </Button>
        </StepActions>
      </div>
    );
  }
  if (load.status === 'failed') {
    return (
      <div className={stepRootClass}>
        <Callout tone="error" live>
          {copy.invite.loadFailed}
        </Callout>
        <Button variant="outline" fullWidth className="mt-4" onClick={onRetry}>
          {copy.invite.retry}
        </Button>
      </div>
    );
  }
  if (showSkeleton) return <ListRowsSkeleton rows={2} withPill={false} />;
  if (!showContent || load.status !== 'ready') return null;

  const { invite } = load;
  // SkeletonReveal's wrapper doesn't stretch, and the buttons sit at the bottom on phones
  return (
    <div className={`${stepRootClass} animate-step`}>
      <div className={stepRootClass}>
        <AuthHeading title={copy.invite.title(invite.businessName)} description={copy.invite.description(invite.ownerName)} />
        <ListRow title={invite.staffName} description={copy.invite.who(invite.title, invite.ownerName)} className="border-[#1d2939]/70 bg-[#fefde8]" />
        <Callout tone="info" title={copy.invite.onlyYouTitle} className="mt-4">
          {copy.invite.onlyYouBody}
        </Callout>
        <StepActions>
          <Button fullWidth onClick={onContinue}>
            {copy.invite.continue}
          </Button>
          <TextLink className="mt-1" onClick={onNotMe}>
            {copy.invite.notMe}
          </TextLink>
        </StepActions>
      </div>
    </div>
  );
}

// same number errors as sign-up
const formatErrors = signUpCopy.phone.errors;

function NumberStep({
  invitationId,
  ownerName,
  initialValue,
  onCodeSent,
}: {
  invitationId: string;
  ownerName: string;
  initialValue: string;
  onCodeSent: (input: { phoneInput: string; e164: string; result: SendOtpResult }) => void;
}) {
  const numberCopy = copy.number;
  const [phoneInput, setPhoneInput] = useState(initialValue);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [notOnTeam, setNotOnTeam] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const check = checkNigerianPhone(phoneInput);
    if (!check.ok) {
      setFieldError(check.reason === 'too-short' ? formatErrors.tooShort : formatErrors.invalid);
      return;
    }
    setSending(true);
    setSendError(null);
    try {
      const result = await teamApi.sendJoinCode({ invitationId, phone: check.e164 });
      onCodeSent({ phoneInput, e164: check.e164, result });
    } catch (error) {
      if (error instanceof AuthApiError && error.code === 'not-found') setNotOnTeam(true);
      else if (error instanceof AuthApiError && error.code === 'send-failed') {
        setSendError(WHATSAPP_CODES ? formatErrors.sendFailed : formatErrors.sendFailedTextOnly);
      } else setSendError(requestErrorMessage(error));
    } finally {
      setSending(false);
    }
  }

  const errorText = fieldError ?? (notOnTeam ? numberCopy.notOnTeam : null);

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(event)} className={stepRootClass}>
      <AuthHeading title={numberCopy.title} description={numberCopy.description(ownerName)} />
      <TextField
        label={numberCopy.label}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        autoFocus
        placeholder={numberCopy.placeholder}
        value={phoneInput}
        onChange={(event) => {
          setPhoneInput(event.target.value);
          setFieldError(null);
          setNotOnTeam(false);
        }}
        hasError={errorText !== null}
        helperText={errorText ?? numberCopy.helper}
      />
      {notOnTeam && (
        <Callout tone="error" title={numberCopy.askOwnerTitle} live className="mt-4">
          {numberCopy.askOwnerBody(ownerName)}
        </Callout>
      )}
      {sendError && (
        <Callout tone="error" live className="mt-4">
          {sendError}
        </Callout>
      )}
      <StepActions>
        <Button type="submit" fullWidth loading={sending} disabled={errorText !== null}>
          {numberCopy.submit}
        </Button>
      </StepActions>
    </form>
  );
}
