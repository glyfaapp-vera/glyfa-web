import { useId, useState } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { BackLink } from '@/components/app/BackLink';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { useDialog } from '@/components/ui/useDialog';
import { shareCopy } from '@/data/shareCopy';
import { usePersistentState } from '@/hooks/usePersistentState';
import { bookingUrl, whatsAppShareUrl, withRealLink } from '@/lib/bookingLink';
import { cn } from '@/lib/cn';
import { qrPath } from '@/lib/qrCode';
import { fullStepClass } from '../hours/HoursParts';
import { StepActions } from '../shared/StepActions';
import { useShareActions } from './useShareActions';
import copyIcon from '@/assets/icons/copy.svg';
import edit from '@/assets/icons/edit.svg';
import qrIcon from '@/assets/icons/qr-code.svg';
import illustration from '@/assets/share/fill-calendar.svg';

const copy = shareCopy.share;
const MESSAGE_MAX = 500;

// M-17.9: a page on phones, a pop-up over the profile on desktop
export function ShareStep({ slug, desktop, onClose }: { slug: string; desktop: boolean; onClose: () => void }) {
  const titleId = useId();
  const actions = useShareActions(slug);
  const [showQr, setShowQr] = useState(false);
  // kept while the tab is open
  const [message, setMessage] = usePersistentState(`glyfa.shareMessage.${slug}`, copy.message(actions.link));
  const dialog = useDialog(desktop, onClose);

  const send = () => void window.open(whatsAppShareUrl(withRealLink(message.trim() || actions.link, slug)), '_blank', 'noopener');
  const qr = showQr && <QrSheet slug={slug} onClose={() => setShowQr(false)} />;
  const copyButton = (
    <Button variant="outline" className="max-lg:flex-1 lg:h-[42px]" onClick={() => void actions.copyLink()}>
      <ButtonIcon name="copy" />
      {copy.copyLink}
    </Button>
  );
  const qrButton = (
    <Button variant="outline" className="max-lg:flex-1 lg:h-[42px]" onClick={() => setShowQr(true)}>
      <ButtonIcon name="qr-code" />
      {copy.qr}
    </Button>
  );

  if (desktop) {
    return (
      <>
        <dialog
          {...dialog}
          aria-labelledby={titleId}
          className="m-auto max-h-[calc(100dvh-3rem)] w-[640px] overflow-y-auto rounded-[24px] border-0 bg-white p-8 shadow-[0_16px_40px_rgba(5,13,31,0.22)] backdrop:bg-[#0a0d1a]/45 motion-safe:animate-dialog-pop motion-safe:backdrop:animate-backdrop-in"
        >
          <div className="flex items-center gap-5">
            <img src={illustration} alt="" aria-hidden="true" className="h-[104px] w-[120px]" />
            <div>
              <h2 id={titleId} className="font-head text-[26px] font-semibold leading-[1.5] text-[#070b19]">
                {copy.title}
              </h2>
              <p className="font-body mt-1.5 text-[15px] leading-[18px] text-[#4c5b73]">{copy.body}</p>
              <p className="font-body mt-1.5 text-[15px] font-semibold leading-[18px] text-[#007782]">{copy.noAccount}</p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 rounded-[14px] border border-[#dce2eb] py-3.5 pr-4 pl-4">
            <p className="font-body min-w-0 truncate text-[15px] font-medium leading-[18px] text-[#070b19]">{actions.link}</p>
            <Button variant="outline" className="shrink-0 lg:h-[42px]" onClick={() => void actions.copyLink()}>
              <ButtonIcon name="copy" />
              {copy.copy}
            </Button>
          </div>
          <Message value={message} onChange={setMessage} className="mt-4" />
          <div className="mt-4 flex gap-2.5">
            <Button variant="outline" className={cn(darkButtonClass, 'flex-1 lg:h-[42px]')} onClick={send}>
              <ButtonIcon name="share" />
              {copy.whatsApp}
            </Button>
            {copyButton}
            {qrButton}
          </div>
        </dialog>
        {qr}
      </>
    );
  }

  return (
    <div className={fullStepClass}>
      <BackLink label={copy.back} onClick={onClose} />
      <img src={illustration} alt="" aria-hidden="true" className="mx-auto h-[188px] w-[216px]" />
      <AuthHeading title={copy.title} description={copy.body} className="mt-3 mb-3 text-center [&_h1]:text-[22px]" />
      <button
        type="button"
        onClick={() => void actions.copyLink()}
        aria-label={`${copy.copyLink}: ${actions.link}`}
        className="font-body flex min-h-[46px] items-center gap-3 rounded-[14px] bg-[#edf1f6] px-4 py-3 text-left transition-colors hover:bg-[#f6ff99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]"
      >
        <span className="min-w-0 flex-1 truncate text-[14px] font-medium leading-[17px] text-[#070b19]">{actions.link}</span>
        <img src={copyIcon} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
      </button>
      <Message value={message} onChange={setMessage} className="mt-3" />
      <StepActions className="max-lg:gap-2.5">
        <Button fullWidth onClick={send}>
          <ButtonIcon name="share" />
          {copy.whatsApp}
        </Button>
        <div className="flex gap-2.5">
          {copyButton}
          {qrButton}
        </div>
      </StepActions>
      {qr}
    </div>
  );
}

function Message({ value, onChange, className }: { value: string; onChange: (value: string) => void; className?: string }) {
  const [editing, setEditing] = useState(false);
  const text = 'font-body text-[14px] leading-[21px] text-[#4c5b73] lg:text-[15px] lg:leading-[18px]';
  return (
    <div className={cn('rounded-[14px] border border-[#dce2eb] bg-white px-4 py-3.5 transition-colors', editing && 'border-[#070b19]', className)}>
      {editing ? (
        <textarea
          autoFocus
          aria-label={copy.messageLabel}
          value={value}
          maxLength={MESSAGE_MAX}
          rows={4}
          onChange={(event) => onChange(event.target.value)}
          // 16px on phones, or iOS zooms in
          className={cn(text, 'block w-full resize-none bg-transparent text-[16px] text-[#070b19] outline-none')}
        />
      ) : (
        <p className={cn(text, 'break-words whitespace-pre-wrap')}>{value}</p>
      )}
      <button
        type="button"
        onClick={() => setEditing(!editing)}
        className="font-body -mx-1 mt-1 inline-flex items-center gap-1.5 rounded px-1 py-1 text-[12px] font-semibold leading-[15px] text-[#070b19] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] lg:text-[13px]"
      >
        {!editing && <img src={edit} alt="" aria-hidden="true" className="h-3.5 w-3.5" />}
        {editing ? copy.doneEditing : copy.editMessage}
      </button>
    </div>
  );
}

// DESIGN-PENDING: the QR code button has no screen, so it shows the code with its download
function QrSheet({ slug, onClose }: { slug: string; onClose: () => void }) {
  const { link, downloadQr } = useShareActions(slug);
  const { path, size } = qrPath(bookingUrl(slug));
  return (
    <ConfirmSheet title={shareCopy.qr.title} icon={qrIcon} iconClassName="bg-[#f6ff99]" onClose={onClose}>
      <p className="font-body mt-1 text-[14px] leading-[21px] text-[#4c5b73]">{shareCopy.qr.body}</p>
      <svg role="img" aria-label={shareCopy.qr.alt(link)} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" className="mx-auto my-4 w-[240px] rounded-[16px] border border-[#dce2eb] bg-white">
        <path d={path} fill="#070b19" />
      </svg>
      <Button fullWidth onClick={() => void downloadQr()}>
        <ButtonIcon name="download" />
        {shareCopy.qr.download}
      </Button>
    </ConfirmSheet>
  );
}
