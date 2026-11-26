import { useId, useState, type FormEvent } from 'react';
import { AuthFootnote, AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { TextField } from '@/components/ui/TextField';
import { commonCopy, signUpCopy, TRADES } from '@/data/authCopy';

const copy = signUpCopy.business;

export interface BusinessValues {
  businessName: string;
  trade: string;
  location: string;
}

interface BusinessStepProps {
  initialValues: BusinessValues;
  /** Creates the account. Should throw if it fails. */
  onSubmit: (values: BusinessValues) => Promise<void>;
}

type BusinessErrors = Partial<Record<keyof BusinessValues, string>>;

function findTrade(input: string) {
  const needle = input.trim().toLowerCase();
  return TRADES.find((trade) => trade.toLowerCase() === needle);
}

export function BusinessStep({ initialValues, onSubmit }: BusinessStepProps) {
  const tradeListId = useId();
  const [values, setValues] = useState<BusinessValues>(initialValues);
  const [errors, setErrors] = useState<BusinessErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitFailed, setSubmitFailed] = useState(false);

  function update(field: keyof BusinessValues, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const trade = findTrade(values.trade);
    const nextErrors: BusinessErrors = {
      businessName: values.businessName.trim() ? undefined : copy.errors.businessName,
      trade: trade ? undefined : copy.errors.trade,
      location: values.location.trim() ? undefined : copy.errors.location,
    };
    setErrors(nextErrors);
    if (nextErrors.businessName || nextErrors.trade || nextErrors.location || !trade) return;

    setIsSubmitting(true);
    setSubmitFailed(false);
    try {
      await onSubmit({
        businessName: values.businessName.trim(),
        trade, // the exact list value, with its proper capitalisation
        location: values.location.trim(),
      });
    } catch {
      setSubmitFailed(true);
      setIsSubmitting(false);
    }
  }

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(event)}>
      <AuthHeading title={copy.title} description={copy.description} />

      <div className="flex flex-col gap-5">
        <TextField
          label={copy.businessName.label}
          autoComplete="organization"
          autoFocus
          value={values.businessName}
          onChange={(event) => update('businessName', event.target.value)}
          hasError={Boolean(errors.businessName)}
          helperText={errors.businessName}
        />

        {/* Typeahead over the trade list. Swap for a full combobox later if needed. */}
        <TextField
          label={copy.trade.label}
          list={tradeListId}
          autoComplete="off"
          value={values.trade}
          onChange={(event) => update('trade', event.target.value)}
          hasError={Boolean(errors.trade)}
          helperText={errors.trade ?? copy.trade.helper}
        />
        <datalist id={tradeListId}>
          {TRADES.map((trade) => (
            <option key={trade} value={trade} />
          ))}
        </datalist>

        <TextField
          label={copy.location.label}
          autoComplete="address-level2"
          value={values.location}
          onChange={(event) => update('location', event.target.value)}
          hasError={Boolean(errors.location)}
          helperText={errors.location ?? copy.location.helper}
        />
      </div>

      {submitFailed && (
        <Callout tone="error" live className="mt-5">
          {commonCopy.network}
        </Callout>
      )}

      <Button type="submit" fullWidth loading={isSubmitting} className="mt-6">
        {copy.submit}
      </Button>

      <AuthFootnote>{copy.footnote}</AuthFootnote>
    </form>
  );
}
