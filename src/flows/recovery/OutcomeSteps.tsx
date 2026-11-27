import { useEffect, useState } from 'react';
import { AuthFootnote, AuthHeading } from '@/components/auth/AuthHeading';
import { ConfettiCannon } from '@/components/effects/ConfettiCannon';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ListRow, Pill } from '@/components/ui/ListRow';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { TextLink } from '@/components/ui/TextLink';
import { commonCopy, recoveryCopy } from '@/data/authCopy';
import { formatDateTime, formatTime } from '@/lib/time';
import {
  authApi,
  type RecoveryCase,
  type RecoveryDecision,
  type RecoveryResult,
  type RecoveryStatus,
} from '@/services/authApi';
import { PhotoTrailing } from './ProofStep';
import { useProofPicker } from './useProofPicker';

// ---------------------------------------------------------------------------
// M-03.5 Under review
// ---------------------------------------------------------------------------

interface ReviewStepProps {
  recoveryCase: RecoveryCase;
  newPhoneDisplay: string;
  onAddMore: () => void;
  onCancel: () => void;
  /** Mock API only: lets you jump to each review outcome. Not passed when using the real API. */
  onMockOutcome?: (outcome: RecoveryStatus['status']) => void;
}

export function ReviewStep({ recoveryCase, newPhoneDisplay, onAddMore, onCancel, onMockOutcome }: ReviewStepProps) {
  const copy = recoveryCopy.review;
  const sentAt = formatDateTime(recoveryCase.submittedAt);

  return (
    <div>
      <AuthHeading title={copy.title} description={copy.description(newPhoneDisplay, recoveryCase.reference)} />

      <div className="flex flex-col gap-2.5">
        <Callout tone="info" title={copy.onHold.title}>
          {copy.onHold.body}
        </Callout>
        <ListRow
          title={copy.timeline.sent.title}
          description={sentAt}
          trailing={<Pill tone="success">{copy.timeline.sent.pill}</Pill>}
        />
        <ListRow
          title={copy.timeline.checking.title}
          description={copy.timeline.checking.description}
          trailing={<Pill>{copy.timeline.checking.pill}</Pill>}
        />
        <ListRow
          title={copy.timeline.decision.title}
          description={copy.timeline.decision.description}
          trailing={<Pill>{copy.timeline.decision.pill}</Pill>}
        />
      </div>

      <Button variant="outline" fullWidth className="mt-6" onClick={onAddMore}>
        {copy.addMore}
      </Button>
      <TextLink className="mt-6" onClick={onCancel}>
        {copy.cancel}
      </TextLink>

      {onMockOutcome && (
        <div className="mt-8 rounded-[12px] border border-dashed border-[#98a2b3] p-3">
          <p className="font-body mb-2 text-[11px] font-medium uppercase tracking-wide text-[#667085]">
            Mock API only: simulate review outcome
          </p>
          <div className="flex flex-wrap gap-2">
            {(['needs-more', 'approved', 'not-approved'] as const).map((outcome) => (
              <button
                key={outcome}
                type="button"
                onClick={() => onMockOutcome(outcome)}
                className="font-body rounded-full bg-[#f2f4f7] px-2.5 py-1 text-[12px] text-[#344054] hover:bg-[#e4e7ec]"
              >
                {outcome}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// M-03.6 Needs one more thing
// ---------------------------------------------------------------------------

interface MoreProofStepProps {
  request: Extract<RecoveryStatus, { status: 'needs-more' }>;
  /** Sends the replacement photo. Should throw if it fails. */
  onSubmit: (fileId: string) => Promise<void>;
  onContactSupport: () => void;
}

export function MoreProofStep({ request, onSubmit, onContactSupport }: MoreProofStepProps) {
  const copy = recoveryCopy.moreProof;
  const item = recoveryCopy.proof.items.find((proofItem) => proofItem.id === request.item);
  const { photos, pick, inputProps } = useProofPicker();
  const photo = photos[request.item];
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleSubmit() {
    if (!photo?.fileId || isSubmitting) return;
    setIsSubmitting(true);
    setFailed(false);
    try {
      await onSubmit(photo.fileId);
    } catch {
      setFailed(true);
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <AuthHeading title={copy.title} description={copy.description} />
      <input {...inputProps} />

      <div className="flex flex-col gap-2.5">
        <Callout tone="notice" title={request.title}>
          {request.body}
        </Callout>
        <ListRow
          title={item?.title ?? 'Photo'}
          description={photo?.error ?? photo?.fileName ?? 'Retake in good light'}
          descriptionIsError={photo?.status === 'failed'}
          trailing={
            <PhotoTrailing
              state={photo}
              onPick={() => pick(request.item)}
              label={item?.title ?? 'Photo'}
              emptyLabel={copy.retake}
            />
          }
        />
      </div>

      {failed && (
        <Callout tone="error" live className="mt-5">
          {commonCopy.network}
        </Callout>
      )}

      <Button
        fullWidth
        className="mt-6"
        loading={isSubmitting}
        disabled={photo?.status !== 'added'}
        onClick={() => void handleSubmit()}
      >
        {copy.submit}
      </Button>
      <TextLink className="mt-6" onClick={onContactSupport}>
        {copy.talkToUs}
      </TextLink>
    </div>
  );
}

// ---------------------------------------------------------------------------
// M-03.8 You are back in
// ---------------------------------------------------------------------------

interface BackInStepProps {
  result: RecoveryResult;
  newPhoneDisplay: string;
  onOpenBusiness: () => void;
  onSeeDecision: () => void;
}

export function BackInStep({ result, newPhoneDisplay, onOpenBusiness, onSeeDecision }: BackInStepProps) {
  const copy = recoveryCopy.backIn;
  const devices = copy.devices(result.devicesSignedOut);

  return (
    <div>
      <ConfettiCannon fireOnMount />
      <AuthHeading title={copy.title(result.displayName)} description={copy.description(newPhoneDisplay)} />

      <div className="flex flex-col gap-2.5">
        <ListRow title={devices.title} description={devices.description} trailing={<Pill tone="success">{devices.pill}</Pill>} />
        <ListRow
          title={copy.oldNumber.title}
          description={copy.oldNumber.description}
          trailing={<Pill tone="success">{copy.oldNumber.pill}</Pill>}
        />
        <ListRow
          title={copy.records.title}
          description={copy.records.description}
          trailing={<Pill tone="success">{copy.records.pill}</Pill>}
        />
      </div>

      <Button fullWidth className="mt-6" onClick={onOpenBusiness}>
        {copy.open}
      </Button>
      <TextLink className="mt-6" onClick={onSeeDecision}>
        {copy.seeDecision}
      </TextLink>
    </div>
  );
}

// ---------------------------------------------------------------------------
// M-03.9 How this was decided
// ---------------------------------------------------------------------------

export function DecisionStep({ reference }: { reference: string }) {
  const copy = recoveryCopy.decision;
  const [decision, setDecision] = useState<RecoveryDecision | null>(null);
  const [failed, setFailed] = useState(false);
  const { showSkeleton, showContent } = useSkeletonTiming(decision === null && !failed);

  useEffect(() => {
    let cancelled = false;
    authApi
      .getRecoveryDecision(reference)
      .then((result) => {
        if (!cancelled) setDecision(result);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [reference]);

  return (
    <div>
      <AuthHeading title={copy.title} description={copy.description} />

      {failed ? (
        <Callout tone="error" live>
          {commonCopy.network}
        </Callout>
      ) : showSkeleton ? (
        <ListRowsSkeleton rows={5} withPill={false} />
      ) : !showContent || !decision ? null : (
        <SkeletonReveal>
          <ul className="flex flex-col gap-2.5">
            <li>
              <ListRow
                title={copy.decision}
                description={`${decision.outcome === 'approved' ? copy.approved : copy.notApproved} · ${formatDateTime(decision.decidedAt)}`}
                trailing={
                  decision.outcome === 'approved' ? <Pill tone="success">{copy.approved}</Pill> : <Pill>{copy.notApproved}</Pill>
                }
              />
            </li>
            <li>
              <ListRow title={copy.proof} description={decision.proofReviewed} />
            </li>
            <li>
              <ListRow title={copy.reviewer} description={decision.reviewer} />
            </li>
            <li>
              <ListRow title={copy.why} description={decision.why} />
            </li>
            {decision.devicesSignedOut && (
              <li>
                <ListRow
                  title={copy.devices}
                  description={`${decision.devicesSignedOut.count} ${decision.devicesSignedOut.count === 1 ? 'device' : 'devices'}, ${formatTime(decision.devicesSignedOut.at)}`}
                />
              </li>
            )}
          </ul>
          <AuthFootnote>{copy.footnote}</AuthFootnote>
        </SkeletonReveal>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// M-03.10 Not approved
// ---------------------------------------------------------------------------

interface NotApprovedStepProps {
  reason: string;
  onTryAgain: () => void;
  onContactSupport: () => void;
  onSeeDecision: () => void;
}

export function NotApprovedStep({ reason, onTryAgain, onContactSupport, onSeeDecision }: NotApprovedStepProps) {
  const copy = recoveryCopy.notApproved;
  return (
    <div>
      <AuthHeading title={copy.title} description={copy.description} />

      <Callout tone="error" title={copy.noticeTitle}>
        {reason}
      </Callout>

      <div className="mt-6 flex flex-col gap-3">
        <Button fullWidth onClick={onTryAgain}>
          {copy.tryAgain}
        </Button>
        <Button variant="outline" fullWidth onClick={onContactSupport}>
          {copy.contact}
        </Button>
      </div>
      <TextLink className="mt-6" onClick={onSeeDecision}>
        {copy.seeDecision}
      </TextLink>
    </div>
  );
}
