import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { useToast } from '@/components/ui/Toast';
import { messageCopy as copy } from '@/data/messageCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { MAX_LENGTH, messageApi, type Channel, type MessageSetting } from '@/services/messageApi';
import { DarkButton, Icon } from '../customerBooking/BookingParts';
import { fillTemplate, insertToken, REBOOK_KINDS, sampleValues, tokensFor, type Token } from './messageRules';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import checkRead from '@/assets/icons/solar-check-read.svg';

const CHANNELS: readonly Channel[] = ['whatsapp', 'sms'];

// M-40.2: one message's wording, for WhatsApp and for the SMS sent when WhatsApp fails
export function MessageEditor({ setting, layout, onSaved }: { setting: MessageSetting; layout: 'page' | 'panel'; onSaved: (setting: MessageSetting) => void }) {
  const toast = useToast();
  const [channel, setChannel] = useState<Channel>('whatsapp');
  const [draft, setDraft] = useState({ whatsapp: setting.whatsapp, sms: setting.sms });
  const [busy, setBusy] = useState<'save' | 'reset' | null>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const text = draft[channel];
  const max = MAX_LENGTH[channel];
  const tooLong = (Object.keys(draft) as Channel[]).find((key) => draft[key].length > MAX_LENGTH[key]);
  const empty = !draft.whatsapp.trim() || !draft.sms.trim();
  const changed = draft.whatsapp !== setting.whatsapp || draft.sms !== setting.sms;
  const title = copy.kinds[setting.kind].editTitle;

  function add(token: Token) {
    const box = boxRef.current;
    const next = insertToken(text, token, box?.selectionStart ?? text.length, box?.selectionEnd ?? text.length);
    setDraft((current) => ({ ...current, [channel]: next.text }));
    requestAnimationFrame(() => {
      box?.focus();
      box?.setSelectionRange(next.caret, next.caret);
    });
  }

  async function save() {
    if (tooLong) {
      setChannel(tooLong);
      return;
    }
    setBusy('save');
    try {
      onSaved(await messageApi.saveWording(setting.kind, draft));
      toast({ tone: 'success', title: copy.editor.saved });
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
    }
    setBusy(null);
  }

  async function reset() {
    setBusy('reset');
    try {
      const next = await messageApi.resetWording(setting.kind);
      setDraft({ whatsapp: next.whatsapp, sms: next.sms });
      onSaved(next);
      toast({ tone: 'success', title: copy.editor.resetDone });
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
    }
    setBusy(null);
  }

  const resetButton = (
    <Button variant="outline" disabled={!setting.custom && !changed} loading={busy === 'reset'} className="h-10 rounded-[12px] border-0 bg-transparent px-1 text-[14px] font-semibold text-[#666666] lg:h-10 lg:text-[14px]" onClick={() => void reset()}>
      {copy.editor.reset}
    </Button>
  );
  const saveButton = (
    <DarkButton disabled={!changed || empty} loading={busy === 'save'} onClick={() => void save()}>
      <Icon src={checkCircle} className="h-[18px] w-[18px] invert" />
      {copy.editor.save}
    </DarkButton>
  );

  return (
    <div className="font-body flex flex-col gap-5">
      <h1 tabIndex={-1} className="font-head text-[24px] leading-[36px] font-semibold text-[#070b19] outline-none">
        {title}
      </h1>
      <div role="radiogroup" aria-label={copy.editor.channel} className="relative flex gap-2">
        <GooeyPill activeKey={channel} fill="bg-[#070b19]" />
        {CHANNELS.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={option === channel}
            data-goo-active={option === channel}
            onClick={() => setChannel(option)}
            className={cn(
              'group h-[34px] rounded-full border px-4 text-[13px] transition-colors focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2 focus-visible:outline-none',
              option === channel ? 'border-transparent font-semibold text-white' : 'border-[#e2e4e9] bg-white font-medium text-[#666666] hover:border-[#070b19]',
            )}
          >
            <span className={gooeyLabel}>{option === 'whatsapp' ? copy.editor.whatsapp : copy.editor.sms}</span>
          </button>
        ))}
      </div>

      <section aria-live="polite" className={cn('flex flex-col gap-2.5 rounded-[22px] p-4 transition-colors duration-300', channel === 'whatsapp' ? 'bg-[#e8f5e5]' : 'bg-[#f4f5f7]')}>
        <p className="text-[12px] font-medium text-[#666666]">{copy.editor.preview(sampleValues(setting.kind).Name)}</p>
        <div className="flex flex-col gap-1.5 rounded-[18px] bg-white px-3.5 py-3">
          <p className="text-[14px] leading-5 break-words whitespace-pre-wrap text-[#070b19]">{fillTemplate(text, sampleValues(setting.kind)) || ' '}</p>
          <p className="flex items-center justify-end gap-1 text-[11px] text-[#666666]">
            {copy.editor.previewTime[setting.kind]}
            {channel === 'whatsapp' && <Icon src={checkRead} className="h-3.5 w-3.5" />}
          </p>
        </div>
      </section>

      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <label htmlFor={`message-${setting.kind}`} className="text-[13px] font-medium text-[#666666]">
            {copy.editor.message}
          </label>
          <span className={cn('text-[12px] font-medium tabular-nums transition-colors', text.length > max ? 'text-[#bf2626]' : 'text-[#666666]')}>{copy.editor.count(text.length, max)}</span>
        </div>
        <textarea
          ref={boxRef}
          id={`message-${setting.kind}`}
          value={text}
          rows={3}
          aria-invalid={text.length > max || !text.trim() ? true : undefined}
          onChange={(event) => setDraft((current) => ({ ...current, [channel]: event.target.value }))}
          className={cn(
            'min-h-[91px] resize-none rounded-[18px] border-[1.5px] bg-white px-4 py-3.5 text-[14px] leading-5 text-[#070b19] transition-colors outline-none',
            text.length > max || !text.trim() ? 'border-[#bf2626]' : 'border-[#e2e4e9] focus:border-[#070b19]',
          )}
        />
        {(text.length > max || !text.trim()) && <p className="text-[13px] text-[#bf2626]">{text.trim() ? copy.editor.tooLong(max) : copy.editor.empty}</p>}
        <div className="flex flex-wrap gap-2">
          {tokensFor(setting.kind).map((token) => (
            <button
              key={token}
              type="button"
              aria-label={copy.editor.addLabel(token)}
              onClick={() => add(token)}
              className="h-[30px] rounded-full bg-[#f4f5f7] px-3 text-[13px] font-medium text-[#070b19] transition-[background-color,transform] hover:bg-[#eeff00] focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none active:scale-95 motion-reduce:active:scale-100"
            >
              {copy.editor.add(token)}
            </button>
          ))}
        </div>
        {channel === 'whatsapp' && <p className="text-[12px] leading-4 text-[#666666]">{REBOOK_KINDS.includes(setting.kind) ? copy.editor.rebookNote : copy.editor.metaNote}</p>}
      </div>

      {layout === 'page' ? (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e2e4e9] bg-white px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-[560px] items-center justify-between gap-3">
            {resetButton}
            {saveButton}
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 pt-1">
          {resetButton}
          {saveButton}
        </div>
      )}
    </div>
  );
}
