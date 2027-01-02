import { useId, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import arrowRight from '@/assets/icons/solar-arrow-right.svg';
import { Button } from '@/components/ui/Button';
import { launchCopy } from '@/data/launchCopy';
import { cn } from '@/lib/cn';
import { checkNigerianPhone } from '@/lib/phone';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { launchWaitlistApi } from '@/services/launchWaitlistApi';
import { saveJoined } from './joinedStore';
import { LockIcon } from './LockIcon';
import { NumberWalker } from './NumberWalker';

const copy = launchCopy.form;

/** the phone number field, in the hero and again at the end on teal */
export function PhoneForm({ id, onTeal = false, className }: { id?: string; onTeal?: boolean; className?: string }) {
  const navigate = useNavigate();
  const fieldId = useId();
  const noteId = `${fieldId}-note`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const fail = (message: string) => {
    setError(message);
    inputRef.current?.focus();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    if (!phone.trim()) return fail(copy.empty);
    const check = checkNigerianPhone(phone);
    if (!check.ok) return fail(check.reason === 'too-short' ? copy.tooShort : copy.invalid);
    setError(null);
    setSending(true);
    try {
      saveJoined({ ...(await launchWaitlistApi.join(check.e164)), celebrated: false });
      void navigate('/waitlist/joined');
      window.scrollTo(0, 0);
    } catch (problem) {
      setSending(false);
      fail(requestErrorMessage(problem));
    }
  };

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className={cn('font-montserrat relative text-left', className)}>
      <div
        className={cn(
          'flex h-[58px] items-center rounded-[18px] border-2 border-b-[5px] border-[#070b19] bg-white pl-6 transition-shadow focus-within:shadow-[0_0_0_4px_rgba(0,119,130,0.25)] lg:h-[73px] lg:pr-[234px]',
          onTeal && 'focus-within:shadow-[0_0_0_4px_rgba(238,255,0,0.45)]',
          error && 'border-[#d92d20]',
        )}
      >
        <span aria-hidden="true" className="text-[13px] font-bold text-[#007782]">
          {copy.countryShort}
        </span>
        <span aria-hidden="true" className="ml-2 text-[16px] font-semibold text-[#070b19]">
          {copy.dial}
        </span>
        <span aria-hidden="true" className="mx-[18px] h-7 w-0.5 shrink-0 bg-[#dce2eb]" />
        <span className="relative h-full min-w-0 flex-1">
          <input
            ref={inputRef}
            id={id ?? fieldId}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            aria-label={copy.label}
            aria-invalid={error ? true : undefined}
            aria-describedby={noteId}
            placeholder={copy.label}
            value={phone}
            onChange={(event) => {
              setPhone(event.target.value);
              setError(null);
            }}
            // room at the end for the walker, so a long number never runs under them
            className={cn('h-full w-full rounded-r-[14px] bg-transparent text-[16px] text-[#070b19] outline-none placeholder:text-[#8c99ab]', phone && 'pr-9')}
          />
          <NumberWalker value={phone} done={checkNigerianPhone(phone).ok} />
        </span>
      </div>
      <Button
        type="submit"
        loading={sending}
        fullWidth
        className={cn('mt-3 h-[54px] text-[14px] lg:absolute lg:top-[8px] lg:right-[9px] lg:mt-0 lg:h-[50px] lg:w-[224px]', onTeal && 'mt-[18px]')}
      >
        {copy.submit}
        <img src={arrowRight} alt="" className="ml-2 size-[18px]" />
      </Button>
      {/* the note makes way for what's wrong, so nothing below moves */}
      <p
        id={noteId}
        role={error ? 'alert' : undefined}
        className={cn(
          'mt-3 min-h-5 text-[13px] leading-5 lg:mt-4',
          onTeal ? 'text-[#ccebed]' : 'text-center text-[#4c5b73]',
          error && (onTeal ? 'font-semibold text-white' : 'font-medium text-[#d92d20]'),
        )}
      >
        {error ?? (
          <span className={cn('inline-flex items-center gap-2', onTeal && 'max-lg:hidden')}>
            <LockIcon className="size-4 shrink-0" />
            <span>
              {copy.note}
              <span className="max-lg:hidden">{copy.noteMore}</span>.
            </span>
          </span>
        )}
      </p>
    </form>
  );
}
