import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Skeleton, SkeletonBox, SkeletonLine } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { OutlineProgress } from '@/components/ui/OutlineProgress';
import { TextLink } from '@/components/ui/TextLink';
import { businessCopy } from '@/data/businessCopy';
import { cn } from '@/lib/cn';
import { businessApi, LOGO_TYPES, type BusinessLogo } from '@/services/businessApi';
import { LogoBadge } from './LogoBadge';
import { formatFileSize, validateLogoFile } from './profileRules';
import { StepActions, stepRootClass } from '../shared/StepActions';

const copy = businessCopy.logo;

type Problem = 'too-big' | 'wrong-type';

type LogoState =
  | { stage: 'pick'; problem: Problem | null }
  | {
      stage: 'preview';
      file: File;
      previewUrl: string;
      /** 0 to 100 while uploading, null otherwise */
      progress: number | null;
      /** reached 100, showing "Uploaded" for a moment before moving on */
      done: boolean;
      uploadFailed: boolean;
    };

/** how long "Uploaded" stays up before the next screen */
const UPLOADED_PAUSE_MS = 700;

interface LogoStepProps {
  businessName: string;
  onSave: (logo: BusinessLogo) => void;
}

export function LogoStep({ businessName, onSave }: LogoStepProps) {
  const [state, setState] = useState<LogoState>({ stage: 'pick', problem: null });
  const [dragging, setDragging] = useState(false);
  const filesInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const finishTimer = useRef<number | undefined>(undefined);

  // leaving mid-pause (Back) must not save and navigate afterwards
  useEffect(() => () => window.clearTimeout(finishTimer.current), []);

  // free the preview's object URL when it's replaced or the step unmounts
  const previewUrl = state.stage === 'preview' ? state.previewUrl : null;
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function handleFile(file: File) {
    const problem = validateLogoFile(file);
    if (problem) {
      setState({ stage: 'pick', problem });
      return;
    }
    setState({ stage: 'preview', file, previewUrl: URL.createObjectURL(file), progress: null, done: false, uploadFailed: false });
  }

  function onInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // reset so picking the same file again still fires onChange
    event.target.value = '';
    if (file) handleFile(file);
  }

  function onDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  const updatePreview = (patch: Partial<Extract<LogoState, { stage: 'preview' }>>) =>
    setState((previous) => (previous.stage === 'preview' ? { ...previous, ...patch } : previous));

  async function confirmLogo() {
    if (state.stage !== 'preview' || state.progress !== null) return;
    updatePreview({ progress: 0, uploadFailed: false });
    try {
      const { fileId, url } = await businessApi.uploadLogo(state.file, (fraction) =>
        updatePreview({ progress: fraction * 100 }),
      );
      updatePreview({ progress: 100, done: true });
      // let the outline close and "Uploaded" show before moving on
      finishTimer.current = window.setTimeout(() => onSave({ kind: 'photo', fileId, url }), UPLOADED_PAUSE_MS);
    } catch {
      updatePreview({ progress: null, uploadFailed: true });
    }
  }

  const openFiles = () => filesInputRef.current?.click();
  const accept = LOGO_TYPES.join(',');

  const hiddenInputs = (
    <>
      <input ref={filesInputRef} type="file" accept={accept} className="sr-only" tabIndex={-1} aria-hidden onChange={onInputChange} />
      {/* opens the camera on phones */}
      <input
        ref={cameraInputRef}
        type="file"
        accept={accept}
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={onInputChange}
      />
    </>
  );

  if (state.stage === 'preview') {
    return (
      <div className={stepRootClass}>
        {hiddenInputs}
        <AuthHeading title={copy.previewTitle} description={copy.previewDescription} />

        <LogoPreview
          key={state.previewUrl}
          businessName={businessName}
          src={state.previewUrl}
          fileLabel={`${state.file.name} · ${formatFileSize(state.file.size)}`}
          uploadingLabel={copy.uploading(formatFileSize(state.file.size))}
          progress={state.progress}
          done={state.done}
          // a damaged file never loads, don't leave the shimmer running
          onUnreadable={() => setState({ stage: 'pick', problem: 'wrong-type' })}
        />

        {state.uploadFailed && (
          <Callout tone="error" live title={copy.uploadFailed.title} className="mt-5">
            {copy.uploadFailed.body}
          </Callout>
        )}

        <StepActions>
          <Button fullWidth loading={state.progress !== null} onClick={() => void confirmLogo()}>
            {copy.useLogo}
          </Button>
          <Button variant="outline" fullWidth disabled={state.progress !== null} onClick={openFiles}>
            {copy.chooseAnotherShort}
          </Button>
        </StepActions>
      </div>
    );
  }

  const problem = state.problem ? (state.problem === 'too-big' ? copy.tooBig : copy.wrongType) : null;

  return (
    <div className={stepRootClass}>
      {hiddenInputs}
      <AuthHeading title={copy.title} description={copy.description} />

      <button
        type="button"
        onClick={openFiles}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          'flex w-full flex-col items-center gap-2 rounded-[16px] border-2 border-dashed px-5 py-8 text-center transition',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2',
          problem ? 'border-[#fda29b] bg-[#fef3f2]' : 'border-[#d0d5dd] bg-[#f8fafc] hover:border-[#0b0f19]',
          dragging && 'border-[#0b0f19] bg-[#eeff00]/15',
        )}
      >
        <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-full bg-[#eeff00]/30 text-[#0e7c86]">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
            <circle cx="12" cy="13" r="3.5" />
          </svg>
        </span>
        <span className="font-head text-[15px] font-semibold text-[#0b0f19] lg:text-[14px]">{copy.dropTitle}</span>
        <span className="font-body text-[13px] text-[#5b6475] lg:text-[12px]">{copy.dropHint}</span>
      </button>

      {problem ? (
        <Callout tone="error" live title={problem.title} className="mt-4">
          {problem.body}
        </Callout>
      ) : (
        <p className="font-body mt-3 text-center text-[13px] text-[#5b6475] lg:text-[12px]">{copy.initialsHint}</p>
      )}

      <StepActions>
        <Button fullWidth onClick={openFiles}>
          {problem ? (
            copy.chooseAnother
          ) : (
            <>
              <span className="lg:hidden">{copy.chooseGallery}</span>
              <span className="hidden lg:inline">{copy.chooseFiles}</span>
            </>
          )}
        </Button>
        {/* phones only: most laptops would need webcam access for this */}
        {!problem && (
          <Button variant="outline" fullWidth className="lg:hidden" onClick={() => cameraInputRef.current?.click()}>
            {copy.takePhoto}
          </Button>
        )}
        <TextLink onClick={() => onSave({ kind: 'initials' })} className="mt-1">
          {copy.skip}
        </TextLink>
      </StepActions>
    </div>
  );
}

interface LogoPreviewProps {
  businessName: string;
  src: string;
  fileLabel: string;
  uploadingLabel: string;
  progress: number | null;
  done: boolean;
  onUnreadable: () => void;
}

/**
 * Shimmer until the photo has loaded, then fade it in. A big photo can take a moment
 * to decode on a low-end phone, and the box would otherwise sit empty.
 * Keyed by src in the parent, so picking another photo starts from the shimmer again.
 */
function LogoPreview({ businessName, src, fileLabel, uploadingLabel, progress, done, onUnreadable }: LogoPreviewProps) {
  const [loaded, setLoaded] = useState(false);
  const fade = cn('transition-opacity duration-300 motion-reduce:transition-none', loaded ? 'opacity-100' : 'opacity-0');

  return (
    <OutlineProgress progress={progress} radius={16} label={copy.uploadingAria}>
      <div
        className={cn(
          'relative flex flex-col items-center gap-4 rounded-[16px] border bg-white px-5 py-6 transition-colors duration-300',
          // the progress outline takes over the border while uploading
          progress !== null ? 'border-transparent' : 'border-[#e4e7ec]',
        )}
      >
        <div className="relative h-[120px] w-[120px]">
          {!loaded && (
            <Skeleton label={copy.previewLoading} className="absolute inset-0">
              <SkeletonBox className="h-[120px] w-[120px] rounded-[24px]" />
            </Skeleton>
          )}
          <LogoBadge
            name={businessName}
            src={src}
            size="lg"
            className={cn('h-[120px] w-[120px] rounded-[24px]', fade)}
            onLoad={() => setLoaded(true)}
            onError={onUnreadable}
          />
        </div>

        {loaded ? (
          <p
            key={done ? 'done' : progress !== null ? 'uploading' : 'file'}
            className={cn('font-body animate-step text-[13px]', done ? 'font-medium text-[#027a48]' : 'text-[#5b6475]')}
          >
            {done ? copy.uploaded : progress !== null ? uploadingLabel : fileLabel}
          </p>
        ) : (
          <Skeleton label={copy.previewLoading}>
            <SkeletonLine width="140px" />
          </Skeleton>
        )}

        <div className="flex items-center gap-3 rounded-[12px] border border-[#e4e7ec] px-3 py-2">
          <div className="relative h-10 w-10">
            {!loaded && (
              <Skeleton label={copy.previewLoading} className="absolute inset-0">
                <SkeletonBox className="h-10 w-10 rounded-[10px]" />
              </Skeleton>
            )}
            <LogoBadge name={businessName} src={src} className={fade} />
          </div>
          <span className="font-head text-[14px] font-semibold text-[#0b0f19]">{businessName}</span>
        </div>
      </div>
    </OutlineProgress>
  );
}
