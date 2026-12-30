import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { useToast } from '@/components/ui/Toast';
import { messageCopy as copy } from '@/data/messageCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { ALWAYS_SENT, messageApi, type MessageKind, type MessageSetting, type MessageSettings } from '@/services/messageApi';
import { usePageTitle } from '@/pages/app/usePageTitle';
import { Icon } from '../customerBooking/BookingParts';
import { LoadFailed } from '../customers/LoadFailed';
import { MessageEditor } from './MessageEditor';
import { allowanceState } from './messageRules';
import arrowRight from '@/assets/icons/solar-arrow-right.svg';
import calendar from '@/assets/icons/solar-calendar.svg';
import chat from '@/assets/icons/solar-chat-round-dots.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import clock from '@/assets/icons/solar-clock-circle.svg';
import closeCircle from '@/assets/icons/solar-close-circle.svg';
import restart from '@/assets/icons/solar-restart.svg';

const KINDS: readonly MessageKind[] = ['confirmed', 'day-before', 'two-hours', 'changed', 'thank-you', 'miss-you'];
const ICONS: Record<MessageKind, string> = { confirmed: checkCircle, 'day-before': calendar, 'two-hours': clock, changed: restart, 'thank-you': chat, 'miss-you': chat };
/** desktop opens with the one the design shows */
const FIRST: MessageKind = 'day-before';

const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const resetDay = (key: string) => dayMonth.format(new Date(`${key}T12:00:00`));

// /app/messages/:kind? — M-40.1 and M-40.4, with M-40.2 as its own page on phones and beside the list on desktop
export function MessagesPage() {
  usePageTitle(copy.title);
  const { business } = useAppData();
  const { kind } = useParams();
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const toast = useToast();
  const [settings, setSettings] = useState<MessageSettings | null>(null);
  const [failed, setFailed] = useState(false);
  const [switching, setSwitching] = useState<MessageKind | null>(null);
  const timing = useSkeletonTiming(!settings && !failed);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setSettings(await messageApi.getSettings());
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (business.viewer.role === 'staff') return <Navigate to="/app/more" replace />;
  if (kind !== undefined && !(KINDS as readonly string[]).includes(kind)) return <Navigate to="/app/messages" replace />;

  const selected = (kind as MessageKind | undefined) ?? (desktop ? FIRST : undefined);
  const replace = (next: MessageSetting) => setSettings((current) => current && { ...current, messages: current.messages.map((item) => (item.kind === next.kind ? next : item)) });

  async function toggle(item: MessageSetting, on: boolean) {
    setSwitching(item.kind);
    replace({ ...item, on });
    try {
      replace(await messageApi.setOn(item.kind, on));
      toast({ tone: 'success', title: (on ? copy.turnedOn : copy.turnedOff)(copy.kinds[item.kind].title), topic: `message-${item.kind}` });
    } catch (error) {
      replace(item);
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
    }
    setSwitching(null);
  }

  const back = <BackLink label={copy.back} onClick={() => navigate('/app/more')} />;
  if (failed) {
    return (
      <div className="font-body flex flex-col gap-5">
        {back}
        <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={() => void load()} />
      </div>
    );
  }
  if (!settings) {
    return (
      <div className="font-body flex flex-col gap-5">
        {back}
        {timing.showSkeleton && <ListRowsSkeleton rows={5} withPill={false} />}
      </div>
    );
  }

  const selectedSetting = settings.messages.find((item) => item.kind === selected);

  // phones: the editor is its own page (M-40.2)
  if (!desktop && selectedSetting) {
    return (
      <div className="animate-step flex flex-col gap-5 pb-28">
        <BackLink label={copy.title} onClick={() => navigate('/app/messages')} />
        <MessageEditor key={selectedSetting.kind} setting={selectedSetting} layout="page" onSaved={replace} />
      </div>
    );
  }

  const { left, fraction, low } = allowanceState(settings.allowance.used, settings.allowance.limit);
  const resets = resetDay(settings.allowance.resetsOn);
  // running low (M-40.4): the ones that pause come first, under the warning
  const shown = low ? settings.messages.filter((item) => !ALWAYS_SENT.includes(item.kind)) : settings.messages;

  return (
    <div className="animate-step font-body flex flex-col gap-5 pb-28 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-7 lg:pb-0">
      <div className="flex flex-col gap-5">
        <div className="lg:hidden">{back}</div>
        <div>
          <h1 tabIndex={-1} className="font-head text-[26px] leading-[34px] font-semibold text-[#070b19] outline-none">
            {copy.title}
          </h1>
          <p className="mt-1.5 text-[14px] leading-5 text-[#666666]">{copy.line}</p>
        </div>

        <section className={cn('flex flex-col gap-2.5 rounded-[22px] p-[18px]', low ? 'bg-[#fceded]' : 'bg-[#faffcc]')}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[13px] font-medium text-[#666666]">{copy.allowance.thisMonth}</p>
              <p className={cn('mt-0.5 text-[16px] font-semibold', low ? 'text-[#d63030]' : 'text-[#070b19]')}>{copy.allowance.left(left, settings.allowance.limit)}</p>
            </div>
            <p className="mt-2.5 shrink-0 text-[12px] text-[#666666] italic">{copy.allowance.resets(resets)}</p>
          </div>
          <Meter fraction={fraction} low={low} />
        </section>

        {low && (
          <section className="flex flex-col gap-3 rounded-[22px] border border-[#e2e4e9] bg-white px-[18px] py-4">
            <h2 className="text-[15px] font-semibold text-[#070b19]">{copy.low.title}</h2>
            <p className="flex gap-2.5 text-[13px] leading-[18px] text-[#666666] italic">
              <Icon src={checkCircle} className="mt-px h-4 w-4" />
              {copy.low.always}
            </p>
            <p className="flex gap-2.5 text-[13px] leading-[18px] text-[#666666] italic">
              <Icon src={closeCircle} className="mt-px h-4 w-4" />
              {copy.low.pause(resets)}
            </p>
            {/* TODO(design): where this goes isn't drawn; the plans on the landing page for now */}
            <a
              href="/#pricing"
              className="mt-1 inline-flex h-[46px] items-center justify-center gap-2 rounded-[16px] bg-[#070b19] px-5 text-[15px] font-semibold text-white transition-colors hover:bg-[#1d2233] focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              {copy.low.options}
              <Icon src={arrowRight} className="h-[18px] w-[18px] invert" />
            </a>
          </section>
        )}

        <ul className="overflow-hidden rounded-[24px] bg-white shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
          {shown.map((item, index) => {
            const always = ALWAYS_SENT.includes(item.kind);
            const text = copy.kinds[item.kind];
            const active = desktop && item.kind === selected;
            return (
              <li key={item.kind} className={cn('flex items-center gap-3 px-4 py-3.5 transition-colors duration-200', index > 0 && 'border-t border-[#e2e4e9]', active ? 'bg-[#faffcc]' : 'hover:bg-[#f9fafb]')}>
                <button
                  type="button"
                  aria-label={copy.edit(text.title)}
                  aria-current={active ? 'true' : undefined}
                  onClick={() => navigate(`/app/messages/${item.kind}`, { replace: desktop })}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-[12px] text-left focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-4 focus-visible:outline-none"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[#f4f5f7]">
                    <Icon src={ICONS[item.kind]} className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold text-[#070b19]">{text.title}</span>
                    <span className="mt-[3px] block text-[13px] text-[#666666]">{text.line}</span>
                  </span>
                </button>
                {always ? (
                  <span className="shrink-0 rounded-full bg-[#f4f5f7] px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#070b19]">{copy.always}</span>
                ) : (
                  <Switch checked={item.on} disabled={switching === item.kind} onChange={(on) => void toggle(item, on)} label={text.title} size="xl" whiteKnob className="shrink-0" />
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {desktop && selectedSetting && (
        <div className="lg:pt-1">
          <MessageEditor key={selectedSetting.kind} setting={selectedSetting} layout="panel" onSaved={replace} />
        </div>
      )}
    </div>
  );
}

/** fills from empty when it first shows */
function Meter({ fraction, low }: { fraction: number; low: boolean }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(fraction));
    return () => cancelAnimationFrame(frame);
  }, [fraction]);
  return (
    <div className="h-2 overflow-hidden rounded-[4px] bg-white" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fraction * 100)} aria-label={copy.allowance.thisMonth}>
      <span className={cn('block h-full rounded-[4px] transition-[width] duration-700 ease-out motion-reduce:transition-none', low ? 'bg-[#d63030]' : 'bg-[#070b19]')} style={{ width: `${shown * 100}%` }} />
    </div>
  );
}
