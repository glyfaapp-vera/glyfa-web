import { useEffect, useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { dangerButtonClass, darkButtonClass } from '@/components/ui/buttonStyles';
import { useDialog } from '@/components/ui/useDialog';
import { customerCopy } from '@/data/customerCopy';
import { cn } from '@/lib/cn';
import type { ConsentMethod } from '@/services/customerTypes';
import { ChipGroup } from '../services/ChipGroup';
import { shortDay } from './customerRules';
import blockDanger from '@/assets/icons/block-danger.svg';
import check from '@/assets/icons/check.svg';
import clock from '@/assets/icons/clock.svg';
import edit from '@/assets/icons/edit.svg';
import share from '@/assets/icons/share.svg';

const METHODS: readonly { method: ConsentMethod; icon: string }[] = [
  { method: 'in-person', icon: check },
  { method: 'whatsapp', icon: share },
  { method: 'in-writing', icon: edit },
];

interface HowDialogProps {
  open: boolean;
  /** first name */
  name: string;
  recordedBy: string;
  saving: boolean;
  onSave: (method: ConsentMethod) => void;
  onClose: () => void;
}

// M-38.3: a sheet on phones, a card on desktop. a yes is never saved without how it was said
export function HowDialog({ open, name, recordedBy, saving, onSave, onClose }: HowDialogProps) {
  const copy = customerCopy.how;
  const titleId = useId();
  const groupName = useId();
  const [method, setMethod] = useState<ConsentMethod>('in-person');
  const dialog = useDialog(open, onClose);

  return (
    <dialog
      {...dialog}
      aria-labelledby={titleId}
      className={cn(
        'mx-0 mb-0 mt-auto w-full max-w-none rounded-t-[24px] border-0 bg-white p-0 backdrop:bg-[#0a0d1a]/45 motion-safe:animate-sheet motion-safe:backdrop:animate-backdrop-in',
        'lg:m-auto lg:w-[560px] lg:rounded-[24px] lg:shadow-[0_16px_40px_rgba(5,13,31,0.22)] motion-safe:lg:animate-dialog-pop',
      )}
    >
      <form
        className="flex flex-col gap-3.5 px-5 pt-3 pb-[34px] lg:gap-4 lg:p-7"
        onSubmit={(event) => {
          event.preventDefault();
          onSave(method);
        }}
      >
        <span aria-hidden="true" className="mx-auto h-1 w-10 rounded-[2px] bg-[#dce2eb] lg:hidden" />
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 lg:hidden">
          <button type="button" onClick={onClose} disabled={saving} className="font-body justify-self-start rounded py-2 text-[15px] font-medium text-[#4c5b73] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
            {copy.cancel}
          </button>
          <p className="font-body text-[16px] font-semibold text-[#070b19]">{copy.shortTitle(name)}</p>
          <Button type="submit" variant="outline" loading={saving} className={cn(darkButtonClass, 'h-[41px] justify-self-end text-[14px]')}>
            {copy.save}
          </Button>
        </div>

        <div>
          <h2 id={titleId} className="font-head text-[20px] font-semibold leading-[1.5] text-[#070b19] lg:text-[22px]">
            <span className="lg:hidden">{copy.question}</span>
            <span className="hidden lg:inline">{copy.title(name)}</span>
          </h2>
          <p className="font-body mt-1 hidden text-[14px] leading-[17px] text-[#4c5b73] lg:block">{copy.subtitle}</p>
        </div>

        <div role="radiogroup" aria-labelledby={titleId} className="grid gap-2 lg:grid-cols-3 lg:gap-2.5">
          {METHODS.map((option) => {
            const text = copy.options[option.method];
            const on = method === option.method;
            return (
              <label
                key={option.method}
                className={cn(
                  'font-body flex cursor-pointer items-center gap-3 rounded-[14px] px-[15px] py-3 transition-colors lg:min-h-[120px] lg:flex-col lg:items-start lg:gap-2 lg:rounded-[16px] lg:p-4',
                  'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#070b19] has-[:focus-visible]:ring-offset-2',
                  on ? 'bg-[#f6ff99] shadow-[inset_0_0_0_1.5px_#070b19]' : 'bg-white shadow-[inset_0_0_0_1px_#dce2eb] hover:bg-[#fdffe3]',
                )}
              >
                <input type="radio" name={groupName} value={option.method} checked={on} disabled={saving} onChange={() => setMethod(option.method)} className="sr-only" />
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white">
                  <img src={option.icon} alt="" aria-hidden="true" className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-[15px] font-semibold leading-[18px] text-[#070b19]">{text.title}</span>
                  <span className="mt-0.5 block text-[12px] leading-[15px] text-[#4c5b73] lg:mt-2">
                    <span className="lg:hidden">{text.long}</span>
                    <span className="hidden lg:inline">{text.short}</span>
                  </span>
                </span>
              </label>
            );
          })}
        </div>

        <p className="font-body flex items-center gap-2 text-[13px] text-[#4c5b73]">
          <img src={clock} alt="" aria-hidden="true" className="h-4 w-4" />
          {copy.recorded(shortDay(new Date().toISOString()), recordedBy)}
        </p>

        <div className="hidden justify-end gap-2.5 lg:flex">
          <Button variant="outline" className="lg:h-[42px]" disabled={saving} onClick={onClose}>
            {copy.cancel}
          </Button>
          <Button type="submit" variant="outline" loading={saving} className={cn(darkButtonClass, 'lg:h-[42px]')}>
            <ButtonIcon name="check" />
            {copy.saveConsent}
          </Button>
        </div>
      </form>
    </dialog>
  );
}

// M-38.5: a small card on both sizes. how they said it isn't in the design, but the backend
// won't save a withdrawal without it, and it's a record, so it's asked rather than guessed
export function WithdrawDialog({ open, name, saving, onConfirm, onClose }: { open: boolean; name: string; saving: boolean; onConfirm: (method: ConsentMethod) => void; onClose: () => void }) {
  const copy = customerCopy.withdraw;
  const titleId = useId();
  const bodyId = useId();
  const [method, setMethod] = useState<ConsentMethod | null>(null);
  const dialog = useDialog(open, onClose);

  // asked afresh each time
  useEffect(() => {
    if (open) setMethod(null);
  }, [open]);

  return (
    <dialog
      {...dialog}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      className="m-auto w-[calc(100%-60px)] max-w-[440px] rounded-[24px] border-0 bg-white p-0 shadow-[0_12px_32px_rgba(5,13,31,0.2)] backdrop:bg-[#0a0d1a]/45 motion-safe:animate-dialog-pop motion-safe:backdrop:animate-backdrop-in"
    >
      <div className="flex flex-col items-center gap-3 px-[22px] py-6 text-center lg:gap-4 lg:p-7">
        <span className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-[#ffeded] lg:h-14 lg:w-14">
          <img src={blockDanger} alt="" aria-hidden="true" className="h-6 w-6" />
        </span>
        <h2 id={titleId} className="font-head text-[19px] font-semibold leading-[1.5] text-[#070b19] lg:text-[22px]">
          {copy.title(name)}
        </h2>
        <p id={bodyId} className="font-body text-[14px] leading-[17px] text-[#4c5b73]">
          {copy.body}
        </p>
        <ChipGroup
          label={copy.how}
          options={METHODS.map((option) => option.method)}
          value={method}
          onChange={setMethod}
          format={(value) => customerCopy.how.options[value].title}
          className="[&>div]:justify-center"
        />
        <div className="grid w-full grid-cols-2 gap-2.5">
          <Button variant="outline" className="h-11 text-[14px] lg:h-[42px]" disabled={saving} onClick={onClose}>
            {copy.keep}
          </Button>
          <Button variant="outline" loading={saving} disabled={method === null} className={cn(dangerButtonClass, 'h-11 text-[14px] lg:h-[42px]')} onClick={() => method && onConfirm(method)}>
            <span className="hidden lg:inline">
              <ButtonIcon name="block" />
            </span>
            {copy.confirm}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
