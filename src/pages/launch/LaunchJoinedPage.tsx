import { useEffect, useId, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router';
import copyIcon from '@/assets/icons/solar-copy.svg';
import shareIcon from '@/assets/icons/solar-share.svg';
import stepText from '@/assets/launch/step-text.svg';
import { BlurText } from '@/components/effects/BlurText';
import { ConfettiCannon } from '@/components/effects/ConfettiCannon';
import { readJoined, saveJoined } from '@/components/launch/joinedStore';
import { LaunchShell } from '@/components/launch/LaunchShell';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { launchCopy } from '@/data/launchCopy';
import { metaCopy } from '@/data/metaCopy';
import { whatsAppShareUrl } from '@/lib/bookingLink';
import { cn } from '@/lib/cn';
import { formatPhoneForDisplay } from '@/lib/phone';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { launchWaitlistApi, type LaunchTrade } from '@/services/launchWaitlistApi';

const copy = launchCopy.joined;

const waitlistUrl = () => `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}/waitlist`;

function Details({ entryId }: { entryId: string }) {
  const toast = useToast();
  const areaId = useId();
  const [trade, setTrade] = useState<LaunchTrade | null>(null);
  const [area, setArea] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!trade && !area.trim()) {
      setError(copy.details.empty);
      return;
    }
    setSaving(true);
    try {
      await launchWaitlistApi.saveDetails(entryId, { trade, area: area.trim() });
      toast({ title: copy.details.saved, topic: 'launch' });
    } catch (problem) {
      toast({ tone: 'error', title: copy.details.failed, description: requestErrorMessage(problem), topic: 'launch' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form noValidate onSubmit={(event) => void save(event)} className="rounded-[24px] border border-[#dce2eb] bg-white p-6 text-left">
      <h2 className="text-[18px] leading-[22px] font-semibold">{copy.details.title}</h2>
      <p className="mt-1 text-[13px] leading-4 text-[#4c5b73]">{copy.details.line}</p>
      <fieldset className="mt-[18px]">
        <legend className="text-[14px] leading-[17px] font-semibold">{copy.details.trade}</legend>
        <div className="mt-[18px] flex flex-wrap gap-2">
          {copy.details.trades.map((option) => {
            const picked = trade === option.id;
            return (
              <Button
                key={option.id}
                variant="outline"
                aria-pressed={picked}
                spotColor={picked ? '#1c2540' : undefined}
                onClick={() => {
                  setTrade(picked ? null : option.id);
                  setError(null);
                }}
                className={cn('font-montserrat h-[37px] rounded-full border px-4 text-[14px] lg:h-[37px]', picked ? 'border-[#070b19] bg-[#070b19] text-white' : 'border-[#dce2eb]')}
              >
                {option.label}
              </Button>
            );
          })}
        </div>
      </fieldset>
      <label htmlFor={areaId} className="mt-[18px] block text-[14px] leading-[17px] font-semibold">
        {copy.details.area}
      </label>
      <input
        id={areaId}
        value={area}
        maxLength={80}
        autoComplete="address-level2"
        placeholder={copy.details.areaHint}
        onChange={(event) => {
          setArea(event.target.value);
          setError(null);
        }}
        className="mt-[18px] h-[49px] w-full rounded-[14px] border-[1.5px] border-[#070b19] px-[17px] text-[16px] font-medium outline-none placeholder:font-normal placeholder:text-[#8c99ab] focus-visible:shadow-[0_0_0_4px_rgba(0,119,130,0.25)] lg:text-[15px]"
      />
      {error && (
        <p role="alert" className="mt-2 text-[13px] font-medium text-[#d92d20]">
          {error}
        </p>
      )}
      <Button type="submit" fullWidth loading={saving} className="mt-[18px] h-[50px] text-[14px]">
        {copy.details.save}
      </Button>
    </form>
  );
}

function Share() {
  const toast = useToast();
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(waitlistUrl());
      toast({ title: copy.share.copied, topic: 'launch' });
    } catch {
      toast({ tone: 'error', title: copy.share.copyFailed, description: waitlistUrl(), topic: 'launch' });
    }
  };
  return (
    <section className="rounded-[24px] bg-[#f0feff] p-6 text-left">
      <h2 className="text-[18px] leading-[22px] font-semibold">{copy.share.title}</h2>
      <p className="mt-3.5 text-[14px] leading-[17px] text-[#4c5b73]">{copy.share.body}</p>
      <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row">
        <Button
          variant="outline"
          spotColor="#007782"
          onClick={() => window.open(whatsAppShareUrl(copy.share.message(waitlistUrl())), '_blank', 'noopener')}
          className="h-[50px] rounded-[12px] border-[#070b19] bg-[#070b19] px-5 text-[14px] text-white"
        >
          <img src={shareIcon} alt="" className="size-[18px] invert" />
          {copy.share.whatsApp}
        </Button>
        <Button variant="outline" onClick={() => void copyLink()} className="h-[50px] rounded-[12px] px-10 text-[14px]">
          <img src={copyIcon} alt="" className="size-[18px]" />
          {copy.share.copy}
        </Button>
      </div>
    </section>
  );
}

export function LaunchJoinedPage() {
  const [joined] = useState(readJoined);

  useEffect(() => {
    document.title = metaCopy.launch.joinedTitle;
    if (joined && !joined.celebrated) saveJoined({ ...joined, celebrated: true });
  }, [joined]);

  // opened without joining first
  if (!joined) return <Navigate to="/waitlist" replace />;
  const phone = formatPhoneForDisplay(joined.phone);

  return (
    <LaunchShell>
      <main className="relative overflow-hidden px-5 pt-10 pb-14 lg:pt-[72px] lg:pb-24">
        <div aria-hidden="true" className="absolute top-[-170px] left-1/2 size-[540px] -translate-x-1/2 bg-[radial-gradient(closest-side,rgba(238,255,0,0.35),rgba(238,255,0,0.2)_50%,transparent)] lg:top-[-180px] lg:size-[760px]" />
        <div className="relative mx-auto max-w-[640px] text-center">
          <img src={stepText} alt="" className="launch-rise-in mx-auto h-[220px] w-auto lg:h-[280px]" />
          <h1 className="mt-6 font-serif text-[52px] leading-none lg:text-[84px]">
            <BlurText text={joined.alreadyJoined ? copy.titleAgain : copy.title} delay={250} />
          </h1>
          <p className="launch-rise-in mt-6 text-[15px] leading-[1.6] text-[#4c5b73] lg:text-[18px]" style={{ animationDelay: '500ms' }}>
            {joined.alreadyJoined ? copy.bodyAgain(phone) : copy.body(phone)}
          </p>
          <div className="launch-rise-in mt-6 flex flex-col gap-6" style={{ animationDelay: '700ms' }}>
            <Details entryId={joined.id} />
            <Share />
          </div>
        </div>
      </main>
      {!joined.celebrated && !joined.alreadyJoined && <ConfettiCannon fireOnMount />}
    </LaunchShell>
  );
}
