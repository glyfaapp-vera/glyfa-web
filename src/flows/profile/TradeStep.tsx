import { useState, type FormEvent } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { businessCopy, PROFILE_TRADES } from '@/data/businessCopy';
import { cn } from '@/lib/cn';
import { StepActions, stepRootClass } from '../shared/StepActions';

const copy = businessCopy.trade;
const OTHER = 'other';

interface TradeStepProps {
  initialValue: string | null;
  onSave: (trade: string) => void;
  onCancel: () => void;
}

/** a trade that isn't one of the chips (e.g. from sign-up's longer list) opens as Other */
function initialSelection(value: string | null) {
  if (!value) return { selected: null, other: '' };
  const chip = PROFILE_TRADES.find((trade) => trade.toLowerCase() === value.toLowerCase());
  return chip ? { selected: chip, other: '' } : { selected: OTHER, other: value };
}

export function TradeStep({ initialValue, onSave, onCancel }: TradeStepProps) {
  const initial = initialSelection(initialValue);
  const [selected, setSelected] = useState<string | null>(initial.selected);
  const [other, setOther] = useState(initial.other);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) {
      setError(copy.errors.none);
      return;
    }
    if (selected === OTHER) {
      if (!other.trim()) {
        setError(copy.errors.otherEmpty);
        return;
      }
      // saved as typed (design: "Other trade")
      onSave(other.trim());
      return;
    }
    onSave(selected);
  }

  const options = [...PROFILE_TRADES.map((trade) => ({ value: trade, label: trade })), { value: OTHER, label: copy.other }];

  return (
    <form noValidate onSubmit={handleSubmit} className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />

      <fieldset>
        <legend className="font-head mb-2.5 block text-[15px] font-semibold text-[#0b0f19] lg:text-[13px]">
          {copy.label}
        </legend>
        <div className="flex flex-wrap gap-2">
          {options.map((option) => {
            const isSelected = selected === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setSelected(option.value);
                  setError(null);
                }}
                className={cn(
                  'font-head rounded-full border-[1.5px] px-3.5 py-2 text-[14px] font-semibold transition lg:py-1.5 lg:text-[13px]',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2',
                  isSelected
                    ? 'border-[#0b0f19] bg-[#eeff00] text-[#0b0f19]'
                    : 'border-[#d0d5dd] bg-white text-[#344054] hover:border-[#0b0f19]',
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      {selected === OTHER && (
        <TextField
          className="mt-5 animate-step"
          label={copy.otherLabel}
          autoFocus
          maxLength={40}
          value={other}
          onChange={(event) => {
            setOther(event.target.value);
            setError(null);
          }}
          hasError={error === copy.errors.otherEmpty}
          helperText={error === copy.errors.otherEmpty ? error : copy.otherHelper}
        />
      )}

      {error === copy.errors.none && (
        <Callout tone="error" live className="mt-5">
          {error}
        </Callout>
      )}

      <StepActions>
        <Button type="submit" fullWidth>
          {copy.submit}
        </Button>
        <TextLink onClick={onCancel} className="mt-1">
          {businessCopy.cancel}
        </TextLink>
      </StepActions>
    </form>
  );
}
