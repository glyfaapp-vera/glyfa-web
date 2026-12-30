import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { useToast } from '@/components/ui/Toast';
import { takeoverCopy } from '@/data/backupOwnerCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { backupOwnerApi, STOP_DAYS, type TakeoverRequest } from '@/services/backupOwnerApi';
import { darkAction, lightAction } from '../services/LifecycleDialogs';
import close from '@/assets/icons/solar-close-circle.svg';
import danger from '@/assets/icons/solar-danger-danger.svg';
import user from '@/assets/icons/solar-user.svg';

const copy = takeoverCopy.owner;

/** whole days left to stop it, at least 1 while it's open */
export const daysLeft = (request: TakeoverRequest, now = Date.now()) => Math.max(1, Math.ceil((Date.parse(request.stopBy) - now) / 86_400_000));

/** "today 9:40am", or "Wed 9:40am" */
function asked(iso: string): string {
  const date = new Date(iso);
  const hours = date.getHours();
  const time = `${hours % 12 || 12}:${String(date.getMinutes()).padStart(2, '0')}${hours < 12 ? 'am' : 'pm'}`;
  return `${date.toDateString() === new Date().toDateString() ? 'today' : new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(date)} ${time}`;
}

// X-04.5: on the owner's Home while someone asks to take over. nothing when no one does
export function TakeoverAlert({ className }: { className?: string }) {
  const toast = useToast();
  const [request, setRequest] = useState<TakeoverRequest | null>(null);
  const [busy, setBusy] = useState<'stop' | 'allow' | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    let current = true;
    backupOwnerApi.getPendingTakeover().then(
      (next) => current && setRequest(next),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, []);

  if (!request) return null;
  const left = daysLeft(request);
  const name = request.byName;

  async function act(kind: 'stop' | 'allow') {
    if (!request) return;
    setBusy(kind);
    try {
      await (kind === 'stop' ? backupOwnerApi.stopTakeover(request.id) : backupOwnerApi.allowTakeover(request.id));
      toast({ title: kind === 'stop' ? copy.stopped : copy.allowed });
      setRequest(null);
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
    }
    setBusy(null);
    setAsking(false);
  }

  return (
    <section aria-labelledby="takeover-title" className={cn('font-body flex flex-col gap-4', className)}>
      <div className="rounded-[24px] bg-[#fff0f0] p-5 lg:flex lg:items-start lg:gap-8 lg:p-7">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2.5 text-[13px] font-semibold text-[#bf2626]">
            <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-white">
              <img src={danger} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
            </span>
            {copy.action}
          </p>
          <h2 id="takeover-title" className="font-head mt-3 text-[20px] font-semibold leading-7 text-[#070b19] lg:text-[22px]">
            {copy.title(name)}
          </h2>
          <p className="mt-2 text-[14px] leading-[18px] text-[#070b19] max-lg:hidden">“{request.details}”</p>
          <p className="mt-1 text-[12px] text-[#666666] max-lg:hidden">{copy.metaShort(asked(request.sentAt), request.proofCount)}</p>
        </div>
        <div className="mt-4 lg:mt-0 lg:w-[240px] lg:shrink-0">
          <p className="flex items-baseline gap-2 text-[#bf2626] lg:justify-end">
            <span className="font-head text-[40px] font-semibold leading-none">{left}</span>
            <span className="text-[13px]">
              <span className="lg:hidden">{copy.daysLeftLong}</span>
              <span className="max-lg:hidden">{copy.daysLeft}</span>
            </span>
          </p>
          <div role="progressbar" aria-label={copy.daysLeftLong} aria-valuemin={0} aria-valuemax={STOP_DAYS} aria-valuenow={left} className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#f6d4d4]">
            <span className="block h-full rounded-full bg-[#bf2626] transition-[width] duration-700" style={{ width: `${Math.max(5, ((STOP_DAYS - left) / STOP_DAYS) * 100)}%` }} />
          </div>
        </div>
      </div>

      <div className="rounded-[20px] bg-white p-4 lg:hidden">
        <p className="text-[14px] leading-[18px] text-[#070b19]">“{request.details}”</p>
        <p className="mt-1.5 text-[12px] text-[#666666]">{copy.meta(name, asked(request.sentAt), request.proofCount)}</p>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row">
        <Button variant="outline" fullWidth loading={busy === 'stop'} disabled={busy !== null} onClick={() => void act('stop')} className={cn(darkAction, 'gap-2.5 lg:w-auto lg:px-6')}>
          {copy.stop}
          <img src={close} alt="" aria-hidden="true" className="h-5 w-5 invert" />
        </Button>
        {backupOwnerApi.support.allow && (
          <Button variant="outline" fullWidth disabled={busy !== null} onClick={() => setAsking(true)} className={cn(lightAction, 'lg:w-auto lg:px-6')}>
            {copy.allow(name)}
          </Button>
        )}
      </div>
      <p className="flex gap-2 text-[12px] text-[#666666] max-lg:hidden">
        <img src={user} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
        {copy.note(name)}
      </p>

      {asking && (
        <ConfirmSheet title={copy.allowTitle(name)} icon={danger} iconClassName="bg-[#fff0f0]" onClose={() => busy === null && setAsking(false)}>
          <p className="font-body mt-3 text-[14px] leading-[18px] text-[#666666]">{copy.allowBody}</p>
          <div className="mt-5 flex w-full flex-col gap-2.5 lg:flex-row-reverse">
            <Button variant="outline" fullWidth loading={busy === 'allow'} onClick={() => void act('allow')} className={darkAction}>
              {copy.allowYes}
            </Button>
            <Button variant="outline" fullWidth disabled={busy !== null} onClick={() => setAsking(false)} className={lightAction}>
              {copy.allowNo}
            </Button>
          </div>
        </ConfirmSheet>
      )}
    </section>
  );
}
