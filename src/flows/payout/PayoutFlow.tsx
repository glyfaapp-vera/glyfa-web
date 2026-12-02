import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { FaceIdGlyph, type FaceIdStatus } from '@/components/ui/FaceIdGlyph';
import { GooeySelect } from '@/components/ui/GooeySelect';
import { ActionRow, ListRow, Pill } from '@/components/ui/ListRow';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { CLOCK_ILLUSTRATION_URL, STEP_UP_HERO_IMAGE_URL } from '@/data/assets';
import { NIGERIAN_BANKS } from '@/data/banks';
import { stepUpCopy, stepUpHeroCopy } from '@/data/stepUpCopy';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { formatDayTime } from '@/lib/time';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AuthApiError, OTP_LENGTH } from '@/services/authTypes';
import {
  payoutApi,
  type PayoutAccount,
  type PayoutChange,
  type RecoveryProof,
  type StepUpRecoveryResult,
  type StepUpToken,
} from '@/services/payoutApi';
import { PasskeyNoMatchError } from '@/services/securityTypes';
import { isPasskeyOnHere } from '@/session/lockStore';
import { useSession } from '@/session/SessionProvider';
import { TickIllustration } from '../security/SecurityIcons';
import { Padlock } from '../shared/OwnerOnlyNotice';
import { StepActions, stepRootClass } from '../shared/StepActions';
import { useFlowStep } from '../useFlowStep';
import { RecoveryProofList, useRecoveryProofs } from './RecoveryProofList';

type PayoutStep = 'account' | 'confirm' | 'code' | 'change' | 'changed' | 'failed' | 'recover' | 'sent' | 'recovered';

const SLUGS: Record<PayoutStep, string> = {
  account: '',
  confirm: 'confirm',
  code: 'code',
  change: 'change',
  changed: 'changed',
  failed: 'failed',
  recover: 'recover',
  sent: 'sent',
  recovered: 'recovered',
};

/** the check or red shake stays up this long before the next screen */
const RESULT_PAUSE_MS = 750;
const pause = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

// M-59: changing the payout bank account needs a fresh check first, even on a device that's
// already signed in. the change form only opens after a pass, and the server refuses the change
// without the step-up token it gave out
export function PayoutFlow() {
  const navigate = useNavigate();
  const { signOut } = useSession();
  const { step, goTo } = useFlowStep('/app/payout', SLUGS);
  const [account, setAccount] = useState<PayoutAccount | null>(null);
  const [load, setLoad] = useState<'loading' | 'failed' | 'forbidden' | 'ready'>('loading');
  const [stepUp, setStepUp] = useState<StepUpToken | null>(null);
  const [change, setChange] = useState<PayoutChange | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  const [recovered, setRecovered] = useState<StepUpRecoveryResult | null>(null);
  const { showSkeleton } = useSkeletonTiming(load === 'loading');

  const fetchAccount = useCallback(async () => {
    setLoad('loading');
    try {
      setAccount(await payoutApi.getPayoutAccount());
      setLoad('ready');
    } catch (error) {
      setLoad(error instanceof AuthApiError && error.code === 'forbidden' ? 'forbidden' : 'failed');
    }
  }, []);

  useEffect(() => {
    void fetchAccount();
  }, [fetchAccount]);

  // a pass is good for one change: forget it once the owner has left the change form. done after
  // the move, so the "no pass, no form" guard below doesn't fire on the way out
  useEffect(() => {
    if (step === 'account' || step === 'changed') setStepUp(null);
  }, [step]);

  if (step === null) return <NotFoundPage />;
  if (load === 'forbidden') return <Navigate to="/app/locked" replace />;

  // the change form never opens without a pass; results need something done this visit
  if (step === 'change' && !stepUp) return <Navigate to="/app/payout/confirm" replace />;
  if (step === 'changed' && !change) return <Navigate to="/app/payout" replace />;
  if (step === 'sent' && !reference) return <Navigate to="/app/payout/recover" replace />;
  if (step === 'recovered' && !recovered) return <Navigate to="/app/payout" replace />;

  const passed = (token: StepUpToken) => {
    setStepUp(token);
    goTo('change', { replace: true });
  };

  let content;
  switch (step) {
    case 'account':
      content =
        load !== 'ready' || !account ? (
          load === 'failed' ? (
            <>
              <AuthHeading title={stepUpCopy.account.title} />
              <Callout tone="error" live>
                {stepUpCopy.account.loadFailed}
              </Callout>
              <Button variant="outline" fullWidth className="mt-4" onClick={() => void fetchAccount()}>
                {stepUpCopy.account.retry}
              </Button>
            </>
          ) : (
            <>
              <AuthHeading title={stepUpCopy.account.title} />
              {showSkeleton && <ListRowsSkeleton rows={3} />}
            </>
          )
        ) : (
          <AccountStep
            account={account}
            onChangeBank={() => goTo('confirm')}
            onChangePhone={() => navigate('/app/payout-phone')}
            onShare={() => navigate('/app/share-record')}
          />
        );
      break;
    case 'confirm':
      content = (
        <ConfirmStep
          onPassed={passed}
          onFailed={() => goTo('failed', { replace: true })}
          onCode={() => goTo('code')}
          onCancel={() => goTo('account')}
        />
      );
      break;
    case 'code':
      content = <CodeStep maskedPhone={account?.maskedPhone ?? ''} onPassed={passed} />;
      break;
    case 'change':
      content = (
        <ChangeStep
          stepUp={stepUp!}
          currentBank={account?.bankName ?? ''}
          onSaved={(result) => {
            setChange(result);
            setAccount(result.account);
            goTo('changed', { replace: true });
          }}
          // the pass ran out or was refused: check again, nothing was changed
          onExpired={() => goTo('confirm', { replace: true })}
          onCancel={() => goTo('account')}
        />
      );
      break;
    case 'changed':
      content = (
        <div className={`${stepRootClass} text-center`}>
          <TickIllustration />
          <AuthHeading title={stepUpCopy.changed.title} description={stepUpCopy.changed.description} />
          <Callout tone="success" title={stepUpCopy.changed.loggedTitle} className="text-left">
            {stepUpCopy.changed.logged(
              change!.actorName,
              change!.actorRole,
              formatDayTime(change!.changedAt),
              stepUpCopy.changed.method[change!.method],
            )}
          </Callout>
          <StepActions>
            <Button fullWidth onClick={() => goTo('account', { replace: true })}>
              {stepUpCopy.changed.back}
            </Button>
          </StepActions>
        </div>
      );
      break;
    case 'failed':
      content = (
        <ConfirmStep
          failed
          onPassed={passed}
          onFailed={() => undefined}
          onCode={() => goTo('code')}
          onCancel={() => goTo('account')}
          onRecover={() => goTo('recover')}
        />
      );
      break;
    case 'recover':
      content = (
        <RecoverStep
          onSent={(ref) => {
            setReference(ref);
            goTo('sent', { replace: true });
          }}
        />
      );
      break;
    case 'sent':
      content = (
        <SentStep
          reference={reference!}
          onApproved={(result) => {
            setRecovered(result);
            goTo('recovered', { replace: true });
          }}
        />
      );
      break;
    case 'recovered':
      content = (
        <div className={`${stepRootClass} text-center`}>
          <TickIllustration />
          <AuthHeading title={stepUpCopy.recovered.title} description={stepUpCopy.recovered.description} />
          <Callout tone="success" title={stepUpCopy.recovered.decisionTitle} className="text-left">
            {stepUpCopy.recovered.decisionBody}
          </Callout>
          <ul className="mt-2.5 flex flex-col gap-2.5 text-left">
            <li>
              <ListRow
                title={stepUpCopy.recovered.evidence}
                description={stepUpCopy.recovered.evidenceValue(recovered!.evidence, formatDayTime(recovered!.decidedAt))}
              />
            </li>
            <li>
              <ListRow title={stepUpCopy.recovered.sessions} description={stepUpCopy.recovered.sessionsValue(recovered!.sessionsEnded)} />
            </li>
          </ul>
          <StepActions>
            <Button
              fullWidth
              onClick={async () => {
                await signOut();
                navigate('/signin', { replace: true });
              }}
            >
              {stepUpCopy.recovered.signIn}
            </Button>
          </StepActions>
        </div>
      );
      break;
    default: {
      const unhandled: never = step;
      content = unhandled;
    }
  }

  const onBack =
    step === 'account'
      ? () => navigate('/app/more')
      : step === 'code'
        ? () => goTo('confirm')
        : step === 'recover'
          ? () => goTo('failed')
          : step === 'change'
            ? () => goTo('account')
            : undefined;
  const centered = ['confirm', 'changed', 'failed', 'sent', 'recovered'].includes(step);

  return (
    <AuthLayout
      hero={{ ...stepUpHeroCopy, imageUrl: STEP_UP_HERO_IMAGE_URL }}
      onBack={onBack}
      spacing={centered ? 'centered' : 'compact'}
      pinActions
    >
      <div key={step} className="animate-step max-lg:flex max-lg:flex-1 max-lg:flex-col">
        {content}
      </div>
    </AuthLayout>
  );
}

function AccountStep({
  account,
  onChangeBank,
  onChangePhone,
  onShare,
}: {
  account: PayoutAccount;
  onChangeBank: () => void;
  onChangePhone: () => void;
  onShare: () => void;
}) {
  const copy = stepUpCopy.account;
  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />
      <ul className="flex flex-col gap-2.5">
        <li>
          <ListRow
            title={copy.bank}
            description={copy.bankValue(account.bankName, account.accountLast4)}
            trailing={account.verified ? <Pill tone="success">{copy.verified}</Pill> : undefined}
          />
        </li>
        <li>
          <ListRow title={copy.phone} description={account.maskedPhone} />
        </li>
        <li>
          <ActionRow title={copy.share} description={copy.shareDescription} onClick={onShare} />
        </li>
      </ul>
      <Callout tone="info" title={copy.extraTitle} className="mt-2.5">
        {copy.extraBody}
      </Callout>
      <StepActions>
        <Button fullWidth onClick={onChangeBank}>
          {copy.changeBank}
        </Button>
        <Button variant="outline" fullWidth onClick={onChangePhone}>
          {copy.changePhone}
        </Button>
      </StepActions>
    </div>
  );
}

function ConfirmStep({
  failed = false,
  onPassed,
  onFailed,
  onCode,
  onCancel,
  onRecover,
}: {
  /** "The check did not pass": padlock, Still blocked, Try again and Recover access */
  failed?: boolean;
  onPassed: (token: StepUpToken) => void;
  onFailed: () => void;
  onCode: () => void;
  onCancel: () => void;
  onRecover?: () => void;
}) {
  const [glyph, setGlyph] = useState<FaceIdStatus>('idle');
  const [checking, setChecking] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const passkeyOn = isPasskeyOnHere();

  async function tryPasskey() {
    setChecking(true);
    setRetrying(true);
    setGlyph('scanning');
    try {
      const token = await payoutApi.stepUpWithPasskey();
      setGlyph('success');
      await pause(RESULT_PAUSE_MS);
      onPassed(token);
    } catch (error) {
      setGlyph('error');
      await pause(RESULT_PAUSE_MS);
      if (error instanceof PasskeyNoMatchError) onFailed();
      setRetrying(false);
    } finally {
      setChecking(false);
    }
  }

  if (failed) {
    const copy = stepUpCopy.failed;
    return (
      <div className={`${stepRootClass} text-center`}>
        {retrying ? (
          <FaceIdGlyph status={glyph} className="mx-auto mb-5" />
        ) : (
          <Padlock />
        )}
        <AuthHeading title={copy.title} description={copy.description} />
        <Callout tone="error" live title={copy.calloutTitle} className="text-left">
          {copy.calloutBody}
        </Callout>
        <StepActions>
          <Button fullWidth loading={checking} onClick={() => (passkeyOn ? void tryPasskey() : onCode())}>
            {copy.retry}
          </Button>
          <Button variant="outline" fullWidth disabled={checking} onClick={onRecover}>
            {copy.recover}
          </Button>
        </StepActions>
      </div>
    );
  }

  const copy = stepUpCopy.confirm;
  return (
    <div className={`${stepRootClass} text-center`}>
      <FaceIdGlyph status={glyph} className="mx-auto mb-5" />
      <AuthHeading title={copy.title} description={copy.description} />
      <Callout tone="info" title={copy.evenTitle} className="text-left">
        {copy.evenBody}
      </Callout>
      <StepActions>
        {passkeyOn && (
          <Button fullWidth loading={checking} onClick={() => void tryPasskey()}>
            {copy.passkey}
          </Button>
        )}
        <Button variant={passkeyOn ? 'outline' : 'primary'} fullWidth disabled={checking} onClick={onCode}>
          {copy.code}
        </Button>
        <TextLink className="mt-1" disabled={checking} onClick={onCancel}>
          {copy.cancel}
        </TextLink>
      </StepActions>
    </div>
  );
}

function CodeStep({ maskedPhone, onPassed }: { maskedPhone: string; onPassed: (token: StepUpToken) => void }) {
  const toast = useToast();
  const copy = stepUpCopy.code;
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    void payoutApi.sendStepUpCode('whatsapp').catch(() => undefined);
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checking || code.length !== OTP_LENGTH) return;
    setChecking(true);
    setError(null);
    try {
      const result = await payoutApi.verifyStepUpCode(code);
      if (result !== 'wrong') {
        onPassed(result);
        return;
      }
      setError(copy.wrong);
    } catch (failure) {
      setError(requestErrorMessage(failure));
    }
    setChecking(false);
  }

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(event)} className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />
      <TextField
        label={copy.label}
        isCodeInput
        autoFocus
        maxLength={OTP_LENGTH}
        value={code}
        onChange={(event) => {
          setCode(event.target.value.replace(/\D/g, '').slice(0, OTP_LENGTH));
          setError(null);
        }}
        hasError={Boolean(error)}
        helperText={error ?? (maskedPhone ? copy.sentTo(maskedPhone) : undefined)}
      />
      <StepActions>
        <Button type="submit" fullWidth loading={checking} disabled={code.length !== OTP_LENGTH}>
          {copy.submit}
        </Button>
        <TextLink
          className="mt-1"
          disabled={resending}
          onClick={async () => {
            setResending(true);
            try {
              await payoutApi.sendStepUpCode('sms');
              toast(copy.resent);
            } catch (failure) {
              setError(requestErrorMessage(failure));
            } finally {
              setResending(false);
            }
          }}
        >
          {copy.resend}
        </TextLink>
      </StepActions>
    </form>
  );
}

function ChangeStep({
  stepUp,
  currentBank,
  onSaved,
  onExpired,
  onCancel,
}: {
  stepUp: StepUpToken;
  currentBank: string;
  onSaved: (change: PayoutChange) => void;
  onExpired: () => void;
  onCancel: () => void;
}) {
  const copy = stepUpCopy.change;
  const [bank, setBank] = useState(currentBank);
  const [number, setNumber] = useState('');
  const [numberError, setNumberError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const bankValid = (NIGERIAN_BANKS as readonly string[]).includes(bank);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (!/^\d{10}$/.test(number)) {
      setNumberError(copy.accountError);
      return;
    }
    setSaving(true);
    setFailed(null);
    try {
      onSaved(await payoutApi.changePayoutAccount({ bankName: bank, accountNumber: number }, stepUp));
    } catch (error) {
      const code = error instanceof AuthApiError ? error.code : null;
      if (code === 'forbidden') return onExpired();
      setFailed(code === 'not-found' ? copy.notFound : requestErrorMessage(error));
      setSaving(false);
    }
  }

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(event)} className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />
      <Callout tone="success" title={copy.passedTitle} className="mb-4">
        {copy.passedBody[stepUp.method]}
      </Callout>
      <div className="flex flex-col gap-4">
        <GooeySelect label={copy.bank} options={NIGERIAN_BANKS} value={bank} onChange={setBank} />
        <TextField
          label={copy.accountNumber}
          inputMode="numeric"
          autoComplete="off"
          maxLength={10}
          value={number}
          onChange={(event) => {
            setNumber(event.target.value.replace(/\D/g, '').slice(0, 10));
            setNumberError(null);
            setFailed(null);
          }}
          hasError={Boolean(numberError || failed)}
          helperText={numberError ?? failed ?? copy.accountHelper}
        />
      </div>
      <StepActions>
        <Button type="submit" fullWidth loading={saving} disabled={!bankValid || number.length !== 10}>
          {copy.submit}
        </Button>
        <TextLink className="mt-1" disabled={saving} onClick={onCancel}>
          {copy.cancel}
        </TextLink>
      </StepActions>
    </form>
  );
}

function RecoverStep({ onSent }: { onSent: (reference: string) => void }) {
  const copy = stepUpCopy.recover;
  const { proofs, pick, inputProps } = useRecoveryProofs();
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const kinds = Object.keys(proofs) as RecoveryProof[];
  const allAdded = kinds.every((kind) => proofs[kind].status === 'added');

  async function send() {
    if (!allAdded || sending) return;
    setSending(true);
    setFailed(null);
    const fileIds = Object.fromEntries(
      kinds.map((kind) => {
        const proof = proofs[kind];
        return [kind, proof.status === 'added' ? proof.fileId : ''];
      }),
    ) as Record<RecoveryProof, string>;
    try {
      const { reference } = await payoutApi.submitStepUpRecovery(fileIds);
      onSent(reference);
    } catch (error) {
      setFailed(requestErrorMessage(error));
      setSending(false);
    }
  }

  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />
      <input {...inputProps} />
      <RecoveryProofList proofs={proofs} onPick={pick} />
      <Callout tone="notice" title={copy.reviewTitle} className="mt-2.5">
        {copy.reviewBody}
      </Callout>
      {failed && (
        <Callout tone="error" live className="mt-4">
          {failed}
        </Callout>
      )}
      <StepActions>
        <Button fullWidth loading={sending} disabled={!allAdded} onClick={() => void send()}>
          {copy.submit}
        </Button>
      </StepActions>
    </div>
  );
}

function SentStep({ reference, onApproved }: { reference: string; onApproved: (result: StepUpRecoveryResult) => void }) {
  const copy = stepUpCopy.sent;
  const toast = useToast();
  const [checking, setChecking] = useState(false);
  return (
    <div className={`${stepRootClass} text-center`}>
      <img src={CLOCK_ILLUSTRATION_URL} alt="" className="mx-auto mb-5 h-[92px] w-auto" />
      <AuthHeading title={copy.title} description={copy.description} />
      <Callout tone="notice" title={copy.reviewTitle} className="text-left">
        {copy.reviewBody}
      </Callout>
      <StepActions>
        <Button
          fullWidth
          loading={checking}
          onClick={async () => {
            setChecking(true);
            try {
              const result = await payoutApi.getStepUpRecoveryStatus(reference);
              if (result.status === 'approved') {
                onApproved(result);
                return;
              }
              toast({ tone: 'info', ...copy.stillInReview });
            } catch (error) {
              toast({ tone: 'error', title: requestErrorMessage(error) });
            }
            setChecking(false);
          }}
        >
          {copy.status}
        </Button>
      </StepActions>
    </div>
  );
}
