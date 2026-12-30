import { useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { takeoverCopy } from '@/data/backupOwnerCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { usePageTitle } from '@/pages/app/usePageTitle';
import { backupOwnerApi, type MyBackupRole, type TakeoverReason, type TakeoverRequest } from '@/services/backupOwnerApi';
import { BackButton } from '../commission/PersonRatePage';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { darkAction } from '../services/LifecycleDialogs';
import { Steps } from './BackupOwnerPage';
import handedOver from '@/assets/illustrations/handed-over.svg';
import arrow from '@/assets/icons/solar-arrow-right.svg';
import close from '@/assets/icons/solar-close-circle.svg';
import danger from '@/assets/icons/solar-danger-danger.svg';
import upload from '@/assets/icons/solar-upload.svg';
import user from '@/assets/icons/solar-user.svg';
import wallet from '@/assets/icons/solar-wallet.svg';

const copy = takeoverCopy;
const REASONS: readonly TakeoverReason[] = ['unreachable', 'left', 'other'];
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const weekdayDay = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** "Today, 9:40am" */
function sentWhen(iso: string): string {
  const date = new Date(iso);
  const hours = date.getHours();
  const time = `${hours % 12 || 12}:${String(date.getMinutes()).padStart(2, '0')}${hours < 12 ? 'am' : 'pm'}`;
  return `${date.toDateString() === new Date().toDateString() ? 'Today' : weekdayDay.format(date).replace(',', '')}, ${time}`;
}

// X-04.4, 04.6 and 04.7: the backup owner's side. staff only, and only the backup owner
export function TakeoverPage() {
  const { business } = useAppData();
  const { step } = useParams();
  const { state, retry, showSkeleton, showContent } = useLoad<MyBackupRole>(() => backupOwnerApi.getMyBackupRole());
  const [request, setRequest] = useState<TakeoverRequest | null | undefined>(undefined);
  usePageTitle(copy.review.title);

  if (business.viewer.role !== 'staff') return <Navigate to="/app/backup-owner" replace />;
  if (state.status === 'failed') return <LoadFailed message={copy.failed} retryLabel="Try again" onRetry={retry} />;
  if (state.status !== 'ready' || !showContent) return showSkeleton ? <ListRowsSkeleton rows={4} withPill={false} /> : null;
  const role = state.data;
  const current = request !== undefined ? request : role.request;
  if (!role.isBackup && !current) return <Navigate to="/app/locked" replace />;
  const asking = !current || current.status === 'stopped';
  // the form has its own address: it has no tab bar
  if (step !== undefined && step !== 'ask') return <Navigate to="/app/take-over" replace />;
  if (asking !== (step === 'ask')) return <Navigate to={asking ? '/app/take-over/ask' : '/app/take-over'} replace />;

  return (
    <SkeletonReveal>
      {asking ? (
        <AskForm role={role} stopped={current?.status === 'stopped'} onSent={setRequest} />
      ) : current.status === 'approved' ? (
        <HandedOver role={role} request={current} />
      ) : (
        <UnderReview role={role} request={current} />
      )}
    </SkeletonReveal>
  );
}

function AskForm({ role, stopped, onSent }: { role: MyBackupRole; stopped: boolean; onSent: (request: TakeoverRequest) => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const desktop = useIsDesktop();
  const fileInput = useRef<HTMLInputElement>(null);
  const [reason, setReason] = useState<TakeoverReason>('unreachable');
  const [details, setDetails] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const missing = !details.trim() ? copy.needDetails : files.length === 0 ? copy.needProof : null;

  async function send() {
    setTried(true);
    if (missing) return;
    setBusy(true);
    try {
      onSent(await backupOwnerApi.requestTakeover({ reason, details, proof: files }));
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
      setBusy(false);
    }
  }

  const form = (
    <div className="flex flex-col gap-5">
      <fieldset>
        <legend className="mb-3 text-[13px] font-medium text-[#666666]">{copy.why}</legend>
        <div className="relative flex flex-wrap gap-2">
          <GooeyPill activeKey={reason} fill="bg-[#070b19]" />
          {REASONS.map((option) => {
            const on = option === reason;
            return (
              <button key={option} type="button" aria-pressed={on} data-goo-active={on} disabled={busy} onClick={() => setReason(option)} className={cn('group h-9 rounded-full border px-4 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2', on ? 'border-transparent font-semibold text-white' : 'border-[#e2e4e9] bg-white font-medium text-[#666666] hover:border-[#070b19]')}>
                <span className={gooeyLabel}>{copy.reasons[option](role.ownerName)}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
      <label className="flex flex-col gap-2">
        <span className={cn('text-[13px] font-medium text-[#666666]', !desktop && 'sr-only')}>{copy.more}</span>
        <textarea
          value={details}
          rows={3}
          maxLength={500}
          disabled={busy}
          placeholder={copy.morePlaceholder(role.ownerName)}
          onChange={(event) => setDetails(event.target.value)}
          aria-invalid={tried && !details.trim()}
          className={cn('resize-none rounded-[18px] border-[1.5px] bg-white px-4 py-3.5 text-[15px] leading-5 text-[#070b19] placeholder:text-[#9aa0ab] focus:border-[#070b19] focus:outline-none lg:text-[14px]', tried && !details.trim() ? 'border-[#bf2626]' : 'border-[#e2e4e9]')}
        />
      </label>
      <div>
        <button
          type="button"
          disabled={busy}
          onClick={() => fileInput.current?.click()}
          className={cn('flex w-full items-center gap-3.5 rounded-[20px] border-[1.5px] bg-white p-4 text-left transition hover:border-[#070b19] hover:bg-[#fdffe3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]', tried && files.length === 0 ? 'border-[#bf2626]' : 'border-[#e2e4e9]')}
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-[#f6ff99]">
            <img src={upload} alt="" aria-hidden="true" className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-[15px] font-semibold text-[#070b19]">{copy.proof}</span>
            <span className="block text-[13px] text-[#666666]">{files.length ? copy.proofCount(files.length) : copy.proofBody}</span>
          </span>
        </button>
        <input
          ref={fileInput}
          type="file"
          multiple={backupOwnerApi.support.proofFiles > 1}
          accept="image/*,application/pdf"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            const added = [...(event.target.files ?? [])];
            const most = backupOwnerApi.support.proofFiles;
            setFiles((before) => (most === 1 ? added.slice(0, 1) : [...before, ...added].slice(0, most)));
            event.target.value = '';
          }}
        />
        {files.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {files.map((file, index) => (
              <li key={`${file.name}-${index}`}>
                <button type="button" aria-label={copy.removeFile(file.name)} onClick={() => setFiles((before) => before.filter((_, at) => at !== index))} className="flex h-8 max-w-[240px] items-center gap-1.5 rounded-full bg-[#f4f6fa] pr-2 pl-3 text-[12px] font-medium text-[#070b19] transition hover:bg-[#eef0f3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
                  <span className="truncate">{file.name}</span>
                  <img src={close} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {tried && missing && (
        <p role="alert" className="text-[13px] text-[#bf2626]">
          {missing}
        </p>
      )}
    </div>
  );

  const sendButton = (
    <Button type="submit" variant="outline" fullWidth={!desktop} loading={busy} className={cn(darkAction, 'gap-2.5', desktop && 'self-start px-6', !desktop && 'mt-auto')}>
      {copy.send}
      <img src={arrow} alt="" aria-hidden="true" className="h-5 w-5 invert" />
    </Button>
  );

  return (
    <form
      noValidate
      className="font-body flex min-h-[calc(100dvh-7rem)] flex-col gap-6 lg:min-h-0 lg:pt-2"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      {!desktop && <BackButton label={copy.back} onClick={() => navigate('/app/more')} />}
      <div>
        <h1 className="font-head text-[24px] font-semibold leading-8 text-[#070b19] lg:text-[28px] lg:leading-10">{copy.title(role.businessName)}</h1>
        <p className="mt-2 text-[14px] text-[#666666]">{copy.body(role.ownerName)}</p>
      </div>
      {stopped && <Callout tone="info">{copy.stopped.body(role.ownerName)}</Callout>}
      {desktop ? (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-6 rounded-[24px] bg-white p-6">
            {form}
            {sendButton}
          </div>
          <div className="rounded-[24px] bg-white p-6">
            <p className="mb-4 text-[13px] font-medium text-[#666666]">{copy.next}</p>
            <Steps steps={copy.nextSteps(role.ownerName)} />
          </div>
        </div>
      ) : (
        <>
          {form}
          {sendButton}
        </>
      )}
    </form>
  );
}

type StepState = 'done' | 'now' | 'later';

function UnderReview({ role, request }: { role: MyBackupRole; request: TakeoverRequest }) {
  const review = copy.review;
  const waiting = request.status === 'waiting';
  const steps: { title: string; body: string; state: StepState }[] = [
    { title: review.sent, body: sentWhen(request.sentAt), state: 'done' },
    { title: review.told(role.ownerName), body: waiting ? review.until(weekdayDay.format(new Date(request.stopBy)).replace(',', '')) : review.noReply, state: waiting ? 'now' : 'done' },
    { title: review.check, body: review.checkBody, state: waiting ? 'later' : 'now' },
    { title: review.handed, body: review.handedBody, state: 'later' },
  ];
  return (
    <div className="font-body flex flex-col gap-6 lg:pt-2">
      <div>
        <h1 className="font-head text-[26px] font-semibold leading-[34px] text-[#070b19] lg:text-[32px] lg:leading-[48px]">{review.title}</h1>
        <p className="mt-1.5 text-[14px] text-[#666666] lg:text-[15px]">{review.body}</p>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ol className="rounded-[24px] bg-white p-5 lg:p-6">
          {steps.map((step, index) => (
            <li key={step.title} className="relative flex gap-3.5 pb-6 last:pb-0">
              {index < steps.length - 1 && <span aria-hidden="true" className={cn('absolute top-7 bottom-0 left-[13px] w-px', step.state === 'done' ? 'bg-[#070b19]' : 'bg-[#e2e4e9]')} />}
              <span
                aria-hidden="true"
                className={cn(
                  'relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold',
                  step.state === 'done' && 'bg-[#070b19] text-white',
                  step.state === 'now' && 'border-[1.5px] border-[#070b19] bg-[#eeff00] text-[#070b19] motion-safe:animate-dialog-pop',
                  step.state === 'later' && 'border-[1.5px] border-[#e2e4e9] bg-white text-[#9aa0ab]',
                )}
              >
                {step.state === 'done' ? (
                  <svg viewBox="0 0 16 16" className="h-3 w-3">
                    <path d="m3.5 8.5 3 3 6-7" fill="none" stroke="#eeff00" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  index + 1
                )}
              </span>
              <div className="pt-0.5">
                <p className={cn('text-[15px] font-semibold leading-[19px] lg:text-[14px]', step.state === 'later' ? 'text-[#9aa0ab]' : 'text-[#070b19]')}>{step.title}</p>
                <p className="mt-0.5 text-[13px] leading-4 text-[#666666] lg:text-[12px]">{step.body}</p>
                <span className="sr-only">{step.state === 'done' ? ', done' : step.state === 'now' ? ', now' : ''}</span>
              </div>
            </li>
          ))}
        </ol>
        <p className="flex gap-2 text-[13px] leading-4 text-[#666666] lg:pt-2 lg:text-[12px]">
          <img src={user} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
          {review.note}
        </p>
      </div>
    </div>
  );
}

function HandedOver({ role, request }: { role: MyBackupRole; request: TakeoverRequest }) {
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const done = copy.done;
  const day = dayMonth.format(new Date(request.approvedAt ?? Date.now()));
  const payout = (
    <Button variant="outline" fullWidth onClick={() => navigate('/app/payout')} className={cn(darkAction, 'gap-2.5')}>
      {done.payout}
      <img src={arrow} alt="" aria-hidden="true" className="h-5 w-5 invert" />
    </Button>
  );
  const warning = (
    <p className="flex gap-2 text-[13px] leading-4 text-[#bf2626] lg:text-[12px]">
      <img src={danger} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
      {done.payoutNote}
    </p>
  );
  return (
    <div className="font-body flex min-h-[calc(100dvh-14rem)] flex-col gap-5 lg:min-h-0 lg:gap-6 lg:pt-2">
      <div className="relative flex flex-col items-center overflow-hidden rounded-[28px] bg-[#f6ff99] px-6 py-8 text-center lg:flex-row lg:gap-8 lg:px-10 lg:text-left">
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(#070b19_1px,transparent_1px)] [background-size:12px_12px] opacity-[0.1]" />
        <img src={handedOver} alt="" aria-hidden="true" className="relative h-[96px] w-auto motion-safe:animate-dialog-pop" />
        <div className="relative mt-5 lg:mt-0">
          <h1 className="font-head text-[22px] font-semibold leading-[30px] text-[#070b19] lg:text-[24px]">{done.title(role.businessName)}</h1>
          <p className="mt-2 text-[13px] text-[#666666]">{done.approved(day)}</p>
        </div>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div>
          {desktop && <h2 className="mb-2.5 text-[13px] font-medium text-[#666666]">{done.what}</h2>}
          <dl className="rounded-[24px] bg-white px-5">
            {done.rows.map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-4 border-b border-[#eef0f3] py-4 text-[14px] last:border-b-0 lg:text-[13px]">
                <dt className="text-[#666666]">{row.label}</dt>
                <dd className="font-semibold text-[#070b19]">{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        {desktop ? (
          <div className="flex flex-col gap-4 rounded-[24px] bg-white p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#f6ff99]">
              <img src={wallet} alt="" aria-hidden="true" className="h-5 w-5" />
            </span>
            <h2 className="font-head text-[17px] font-semibold text-[#070b19]">{done.payoutTitle}</h2>
            {warning}
            {payout}
          </div>
        ) : (
          warning
        )}
      </div>
      {!desktop && <div className="mt-auto">{payout}</div>}
    </div>
  );
}
