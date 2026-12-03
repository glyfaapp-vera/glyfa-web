import { useEffect, useState, type FormEvent } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { Skeleton, SkeletonBox } from '@/components/ui/Skeleton';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { businessCopy } from '@/data/businessCopy';
import { cn } from '@/lib/cn';
import { StepActions, stepRootClass } from '../shared/StepActions';
import { matchTrade, useTrades } from '../shared/useTrades';

const copy = businessCopy.trade;
const OTHER = 'other';

interface TradeStepProps {
  initialValue: string | null;
  onSave: (trade: string) => void;
  onCancel: () => void;
}

/** a trade that isn't one of the chips (typed under Other) opens as Other */
function initialSelection(names: readonly string[], value: string | null) {
  if (!value) return { selected: null, other: '' };
  const chip = matchTrade(names, value);
  return chip ? { selected: chip, other: '' } : { selected: OTHER, other: value };
}

export function TradeStep({ initialValue, onSave, onCancel }: TradeStepProps) {
  const trades = useTrades();
  const [selected, setSelected] = useState<string | null>(null);
  const [other, setOther] = useState('');
  const [error, setError] = useState<string | null>(null);

  // the chips come from the backend, so the saved trade is matched once they arrive
  useEffect(() => {
    if (!trades.names) return;
    const initial = initialSelection(trades.names, initialValue);
    setSelected(initial.selected);
    setOther(initial.other);
  }, [trades.names, initialValue]);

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

  const options = trades.names
    ? [...trades.names.map((trade) => ({ value: trade, label: trade })), { value: OTHER, label: copy.other }]
    : [];

  return (
    <form noValidate onSubmit={handleSubmit} className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />

      <fieldset>
        <legend className="font-head mb-2.5 block text-[15px] font-semibold text-[#0b0f19] lg:text-[13px]">
          {copy.label}
        </legend>
        {!trades.names && !trades.failed && (
          <Skeleton label={copy.loading}>
            <div className="flex flex-wrap gap-2">
              {[96, 132, 84, 150, 110, 120].map((width) => (
                <SkeletonBox key={width} className="h-9 rounded-full" style={{ width }} />
              ))}
            </div>
          </Skeleton>
        )}
        {trades.failed && (
          <Callout tone="error" live>
            {copy.loadFailed}{' '}
            <button type="button" className="font-semibold underline underline-offset-2" onClick={() => void trades.retry()}>
              {businessCopy.overview.retry}
            </button>
          </Callout>
        )}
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
        <Button type="submit" fullWidth disabled={!trades.names}>
          {copy.submit}
        </Button>
        <TextLink onClick={onCancel} className="mt-1">
          {businessCopy.cancel}
        </TextLink>
      </StepActions>
    </form>
  );
}
