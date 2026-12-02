import { useRef, useState, type ChangeEvent } from 'react';
import { ListRow, Pill, PillButton } from '@/components/ui/ListRow';
import { stepUpCopy } from '@/data/stepUpCopy';
import { PROOF_MAX_BYTES } from '@/services/authTypes';
import { payoutApi, type RecoveryProof } from '@/services/payoutApi';

const copy = stepUpCopy.recover;

export type ProofUpload =
  | { status: 'empty' }
  | { status: 'uploading'; progress: number; fileName: string }
  | { status: 'added'; fileId: string; fileName: string }
  | { status: 'failed'; error: string };

// Photo ID, Selfie and Business proof for step-up recovery. one hidden file input, uploads with
// real progress shown in the row's pill
export function useRecoveryProofs() {
  const inputRef = useRef<HTMLInputElement>(null);
  const target = useRef<RecoveryProof | null>(null);
  const [proofs, setProofs] = useState<Record<RecoveryProof, ProofUpload>>({
    'photo-id': { status: 'empty' },
    selfie: { status: 'empty' },
    'business-proof': { status: 'empty' },
  });

  const set = (kind: RecoveryProof, value: ProofUpload) => setProofs((previous) => ({ ...previous, [kind]: value }));

  async function upload(kind: RecoveryProof, file: File) {
    if (!file.type.startsWith('image/')) return set(kind, { status: 'failed', error: copy.notImage });
    if (file.size > PROOF_MAX_BYTES) return set(kind, { status: 'failed', error: copy.tooBig });
    set(kind, { status: 'uploading', progress: 0, fileName: file.name });
    try {
      const { fileId } = await payoutApi.uploadRecoveryProof(kind, file, (fraction) =>
        set(kind, { status: 'uploading', progress: Math.round(fraction * 100), fileName: file.name }),
      );
      set(kind, { status: 'added', fileId, fileName: file.name });
    } catch {
      set(kind, { status: 'failed', error: copy.uploadFailed });
    }
  }

  const inputProps = {
    ref: inputRef,
    type: 'file' as const,
    accept: 'image/*',
    className: 'sr-only',
    tabIndex: -1,
    'aria-hidden': true,
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (file && target.current) void upload(target.current, file);
    },
  };

  function pick(kind: RecoveryProof) {
    target.current = kind;
    inputRef.current?.click();
  }

  return { proofs, pick, inputProps };
}

export function RecoveryProofList({
  proofs,
  onPick,
}: {
  proofs: Record<RecoveryProof, ProofUpload>;
  onPick: (kind: RecoveryProof) => void;
}) {
  return (
    <ul className="flex flex-col gap-2.5">
      {copy.items.map((item) => {
        const kind = item.id as RecoveryProof;
        const proof = proofs[kind];
        let trailing;
        if (proof.status === 'added') trailing = <Pill tone="success">✓ {copy.added}</Pill>;
        else if (proof.status === 'uploading') trailing = <Pill>{proof.progress}%</Pill>;
        else
          trailing = (
            <PillButton aria-label={`${item.title}: ${proof.status === 'failed' ? copy.retryUpload : copy.toDo}`} onClick={() => onPick(kind)}>
              {proof.status === 'failed' ? copy.retryUpload : copy.toDo}
            </PillButton>
          );
        return (
          <li key={item.id}>
            <ListRow
              title={item.title}
              description={
                proof.status === 'failed'
                  ? proof.error
                  : proof.status === 'empty'
                    ? item.description
                    : proof.fileName
              }
              descriptionIsError={proof.status === 'failed'}
              trailing={trailing}
            />
          </li>
        );
      })}
    </ul>
  );
}
