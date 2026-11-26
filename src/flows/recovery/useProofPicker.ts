import { useRef, useState, type ChangeEvent } from 'react';
import { recoveryCopy } from '@/data/authCopy';
import { PROOF_MAX_BYTES, uploadProofPhoto } from '@/services/authApi';
import type { ProofItemId, ProofStatus } from '@/types/auth';

export type PhotoItemId = Exclude<ProofItemId, 'customer'>;

export interface PhotoState {
  status: ProofStatus;
  fileId?: string;
  fileName?: string;
  error?: string;
}

const copy = recoveryCopy.proof;

/**
 * File picking and uploading for proof photos. One hidden <input type="file"> is
 * shared by every row: `pick(id)` opens it for that row, then the chosen photo is
 * checked and uploaded straight away.
 */
export function useProofPicker(initial: Partial<Record<PhotoItemId, PhotoState>> = {}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const targetRef = useRef<PhotoItemId | null>(null);
  const [photos, setPhotos] = useState<Partial<Record<PhotoItemId, PhotoState>>>(initial);

  function update(id: PhotoItemId, state: PhotoState) {
    setPhotos((previous) => ({ ...previous, [id]: state }));
  }

  function pick(id: PhotoItemId) {
    targetRef.current = id;
    inputRef.current?.click();
  }

  async function handleFile(file: File) {
    const id = targetRef.current;
    if (!id) return;

    if (!file.type.startsWith('image/')) {
      update(id, { status: 'failed', error: copy.notImage });
      return;
    }
    if (file.size > PROOF_MAX_BYTES) {
      update(id, { status: 'failed', error: copy.tooBig });
      return;
    }

    update(id, { status: 'uploading', fileName: file.name });
    try {
      const { fileId } = await uploadProofPhoto(file);
      update(id, { status: 'added', fileId, fileName: file.name });
    } catch {
      update(id, { status: 'failed', fileName: file.name, error: copy.uploadFailed });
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
      // Reset so picking the same file again still fires onChange.
      event.target.value = '';
      if (file) void handleFile(file);
    },
  };

  return { photos, pick, inputProps };
}
