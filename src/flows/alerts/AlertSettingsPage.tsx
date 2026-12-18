import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { useToast } from '@/components/ui/Toast';
import { alertsCopy } from '@/data/alertsCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { usePageTitle } from '@/pages/app/usePageTitle';
import { alertsApi, announceAlertsChanged, type AlertSettings } from '@/services/alertsApi';
import { BackButton } from '../commission/PersonRatePage';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import bell from '@/assets/icons/solar-bell.svg';
import calendarAdd from '@/assets/icons/solar-calendar-add.svg';
import chat from '@/assets/icons/solar-chat-round-dots.svg';
import clock from '@/assets/icons/solar-clock-circle.svg';
import restart from '@/assets/icons/solar-restart.svg';
import phone from '@/assets/icons/solar-smartphone.svg';
import wallet from '@/assets/icons/solar-wallet.svg';

const copy = alertsCopy.settingsPage;
type TypeKey = keyof AlertSettings['types'];
type ChannelKey = keyof AlertSettings['channels'];

const TYPES: { key: TypeKey; icon: string }[] = [
  { key: 'bookings', icon: calendarAdd },
  { key: 'changes', icon: restart },
  { key: 'money', icon: wallet },
  { key: 'summary', icon: clock },
];
const CHANNELS: { key: ChannelKey; icon: string }[] = [
  { key: 'app', icon: bell },
  { key: 'whatsapp', icon: chat },
  { key: 'sms', icon: phone },
];

/** "21:00" → "9:00pm" */
function hour(value: string): string {
  const [h = 0, m = 0] = value.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`;
}

// M-41.6: what the owner hears about, and where. each change saves at once
export function AlertSettingsPage() {
  const { business } = useAppData();
  const navigate = useNavigate();
  const toast = useToast();
  const desktop = useIsDesktop();
  const { state, retry, showSkeleton, showContent } = useLoad<AlertSettings>(() => alertsApi.getSettings());
  const [edited, setEdited] = useState<AlertSettings | null>(null);
  usePageTitle(alertsCopy.title);
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  const settings = edited ?? (state.status === 'ready' ? state.data : null);

  async function save(next: AlertSettings) {
    const before = settings;
    setEdited(next);
    try {
      setEdited(await alertsApi.saveSettings(next));
      announceAlertsChanged();
    } catch (error) {
      setEdited(before);
      toast({ tone: 'error', title: alertsCopy.failed, description: requestErrorMessage(error) });
    }
  }

  // the morning summary is only on the desktop design
  const types = TYPES.filter((type) => desktop || type.key !== 'summary');

  return (
    <div className="font-body flex flex-col gap-5 lg:gap-6 lg:pt-2">
      {!desktop && <BackButton label={copy.back} onClick={() => navigate('/app/more')} />}
      <div>
        <h1 className="font-head text-[32px] font-semibold leading-[44px] text-[#070b19] lg:leading-[48px]">{alertsCopy.title}</h1>
        {desktop && <p className="mt-1 text-[15px] text-[#666666]">{copy.description}</p>}
      </div>

      {state.status === 'failed' ? (
        <LoadFailed message={alertsCopy.loadFailed} retryLabel={alertsCopy.retry} onRetry={retry} />
      ) : !settings || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={4} withIcon withPill={false} />
      ) : (
        <SkeletonReveal className="grid items-start gap-6 lg:grid-cols-2">
          <section aria-labelledby="alert-types">
            <h2 id="alert-types" className="mb-2.5 text-[13px] font-medium text-[#666666]">
              {copy.about}
            </h2>
            <ul className="rounded-[24px] bg-white px-4">
              {types.map((type) => (
                <li key={type.key} className="flex min-h-[64px] items-center gap-3 border-b border-[#eef0f3] last:border-b-0">
                  <img src={type.icon} alt="" aria-hidden="true" className="h-5 w-5" />
                  <span className="flex-1 text-[15px] font-semibold text-[#070b19] lg:text-[14px]">{copy.types[type.key]}</span>
                  <Switch size="lg" label={copy.types[type.key]} checked={settings.types[type.key]} onChange={(on) => void save({ ...settings, types: { ...settings.types, [type.key]: on } })} />
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="alert-channels">
            <h2 id="alert-channels" className="mb-2.5 text-[13px] font-medium text-[#666666]">
              {copy.sendTo}
            </h2>
            <ul className="rounded-[24px] bg-white px-4">
              {CHANNELS.map((channel) => {
                const on = settings.channels[channel.key];
                return (
                  <li key={channel.key} className="border-b border-[#eef0f3] last:border-b-0">
                    <label className="flex min-h-[60px] cursor-pointer items-center gap-3 has-[:focus-visible]:rounded-[12px] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#070b19]">
                      <img src={channel.icon} alt="" aria-hidden="true" className="h-5 w-5" />
                      <span className="flex-1 text-[15px] font-semibold text-[#070b19] lg:text-[14px]">{copy.channels[channel.key]}</span>
                      <input type="checkbox" checked={on} onChange={(event) => void save({ ...settings, channels: { ...settings.channels, [channel.key]: event.target.checked } })} className="sr-only" />
                      <span aria-hidden="true" className={cn('flex h-[22px] w-[22px] items-center justify-center rounded-[7px] border-[1.5px] transition-colors', on ? 'border-[#070b19] bg-[#070b19]' : 'border-[#d0d5dd] bg-white')}>
                        {on && (
                          <svg viewBox="0 0 16 16" className="h-3 w-3 motion-safe:animate-dialog-pop">
                            <path d="m3.5 8.5 3 3 6-7" fill="none" stroke="#eeff00" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 flex gap-2 text-[13px] leading-4 text-[#666666] lg:text-[12px]">
              <img src={clock} alt="" aria-hidden="true" className="h-4 w-4 shrink-0 opacity-60" />
              {copy.quiet(hour(settings.quiet.from), hour(settings.quiet.to))}
            </p>
          </section>
        </SkeletonReveal>
      )}
    </div>
  );
}
