import { useState, type FormEvent } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ListRow, Pill, PillButton } from '@/components/ui/ListRow';
import { TextField } from '@/components/ui/TextField';
import { recoveryCopy, signUpCopy } from '@/data/authCopy';
import { checkNigerianPhone, formatPhoneForDisplay } from '@/lib/phone';
import type { RecoverySubmission } from '@/services/authApi';
import { useProofPicker, type PhotoItemId, type PhotoState } from './useProofPicker';
import { requestErrorMessage } from '@/lib/requestErrorMessage';

const copy = recoveryCopy.proof;

export interface ProofValues {
  photos: RecoverySubmission['photos'];
  customerPhone?: string;
}

interface ProofStepProps {
  /** should throw on failure */
  onSubmit: (values: ProofValues) => Promise<void>;
}

export function ProofStep({ onSubmit }: ProofStepProps) {
  const { photos, pick, inputProps } = useProofPicker();
  const [customerPhone, setCustomerPhone] = useState<string | null>(null);
  const [customerOpen, setCustomerOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitFailed, setSubmitFailed] = useState<string | null>(null);

  const addedCount =
    Object.values(photos).filter((photo) => photo?.status === 'added').length + (customerPhone ? 1 : 0);
  const anyUploading = Object.values(photos).some((photo) => photo?.status === 'uploading');
  const canSubmit = addedCount >= 2 && !anyUploading;

  async function handleSubmit() {
    if (!canSubmit || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitFailed(null);

    const uploaded: ProofValues['photos'] = {};
    for (const [id, photo] of Object.entries(photos) as [PhotoItemId, PhotoState | undefined][]) {
      if (photo?.status === 'added' && photo.fileId) uploaded[id] = photo.fileId;
    }

    try {
      await onSubmit({ photos: uploaded, customerPhone: customerPhone ?? undefined });
    } catch (error) {
      setSubmitFailed(requestErrorMessage(error));
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <AuthHeading title={copy.title} description={copy.description} />

      <input {...inputProps} />

      <ul className="flex flex-col gap-2.5">
        {copy.items.map((item) => {
          if (item.id === 'customer') {
            return (
              <li key={item.id}>
                <ListRow
                  title={item.title}
                  description={customerPhone ? formatPhoneForDisplay(customerPhone) : item.description}
                  trailing={
                    customerPhone ? (
                      <Pill tone="success">✓ {copy.added}</Pill>
                    ) : (
                      <PillButton aria-expanded={customerOpen} onClick={() => setCustomerOpen(true)}>
                        {copy.add}
                      </PillButton>
                    )
                  }
                />
                {customerOpen && !customerPhone && (
                  <CustomerForm
                    onSave={(phone) => {
                      setCustomerPhone(phone);
                      setCustomerOpen(false);
                    }}
                    onCancel={() => setCustomerOpen(false)}
                  />
                )}
              </li>
            );
          }

          const photo = photos[item.id];
          return (
            <li key={item.id}>
              <ListRow
                title={item.title}
                description={photo?.error ?? photo?.fileName ?? item.description}
                descriptionIsError={photo?.status === 'failed'}
                trailing={<PhotoTrailing state={photo} onPick={() => pick(item.id)} label={item.title} />}
              />
            </li>
          );
        })}
      </ul>

      {submitFailed && (
        <Callout tone="error" live className="mt-5">
          {submitFailed}
        </Callout>
      )}

      <Button
        fullWidth
        className="mt-6"
        loading={isSubmitting}
        disabled={!canSubmit}
        onClick={() => void handleSubmit()}
      >
        {copy.submit}
      </Button>
      {addedCount < 2 && (
        <p className="font-body mt-3 text-center text-[12.5px] text-[#5b6475] lg:text-[12px]" aria-live="polite">
          {copy.needTwo(addedCount)}
        </p>
      )}
    </div>
  );
}

export function PhotoTrailing({
  state,
  onPick,
  label,
  emptyLabel = copy.add,
}: {
  state: PhotoState | undefined;
  onPick: () => void;
  label: string;
  emptyLabel?: string;
}) {
  if (state?.status === 'uploading') return <Pill>{copy.uploading}</Pill>;
  if (state?.status === 'added') return <Pill tone="success">✓ {copy.added}</Pill>;
  return (
    <PillButton aria-label={`${state?.status === 'failed' ? copy.retry : emptyLabel}: ${label}`} onClick={onPick}>
      {state?.status === 'failed' ? copy.retry : emptyLabel}
    </PillButton>
  );
}

function CustomerForm({ onSave, onCancel }: { onSave: (e164: string) => void; onCancel: () => void }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const check = checkNigerianPhone(value);
    if (!check.ok) {
      setError(check.reason === 'too-short' ? signUpCopy.phone.errors.tooShort : signUpCopy.phone.errors.invalid);
      return;
    }
    onSave(check.e164);
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-2 rounded-[12px] border border-[#e4e7ec] bg-white p-3.5">
      <TextField
        label={copy.customerLabel}
        type="tel"
        inputMode="tel"
        autoFocus
        placeholder="0800 000 0000"
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setError(null);
        }}
        hasError={error !== null}
        helperText={error ?? undefined}
      />
      <div className="mt-3 flex justify-end gap-2">
        <PillButton onClick={onCancel}>{copy.customerCancel}</PillButton>
        <PillButton type="submit" className="bg-[#eeff00] text-[#0b0f19] shadow-[inset_0_0_0_1px_#0b0f19] hover:bg-[#f6ff80]">
          {copy.customerSave}
        </PillButton>
      </div>
    </form>
  );
}
