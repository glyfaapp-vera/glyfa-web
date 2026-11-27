import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { AuthFootnote, AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { GooeySelect } from '@/components/ui/GooeySelect';
import { TextField } from '@/components/ui/TextField';
import { commonCopy, LOCATIONS, signUpCopy, TRADES } from '@/data/authCopy';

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

/** The list value the input matches, ignoring case and spaces, or undefined. */
function findOption<T extends string>(options: readonly T[], input: string) {
  const needle = input.trim().toLowerCase();
  return options.find((option) => option.toLowerCase() === needle);
}

export function BusinessStep({ initialValues, onSubmit }: BusinessStepProps) {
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

    const trade = findOption(TRADES, values.trade);
    const location = findOption(LOCATIONS, values.location);
    const nextErrors: BusinessErrors = {
      businessName: values.businessName.trim() ? undefined : copy.errors.businessName,
      trade: trade ? undefined : copy.errors.trade,
      location: location ? undefined : copy.errors.location,
    };
    setErrors(nextErrors);
    if (nextErrors.businessName || !trade || !location) return;

    setIsSubmitting(true);
    setSubmitFailed(false);
    try {
      await onSubmit({
        businessName: values.businessName.trim(),
        // The exact list values, with their proper capitalisation.
        trade,
        location,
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

        <GooeySelect
          label={copy.trade.label}
          options={TRADES}
          value={values.trade}
          onChange={(value) => update('trade', value)}
          hasError={Boolean(errors.trade)}
          helperText={errors.trade ?? copy.trade.helper}
        />

        <GooeySelect
          label={copy.location.label}
          options={LOCATIONS}
          value={values.location}
          onChange={(value) => update('location', value)}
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

      <AuthFootnote>
        {copy.footnote.before}
        <LegalLink to="/terms">{copy.footnote.terms}</LegalLink>
        {copy.footnote.and}
        <LegalLink to="/privacy">{copy.footnote.privacy}</LegalLink>
        {copy.footnote.after}
      </AuthFootnote>
    </form>
  );
}

/** Opens in a new tab so the half-filled form isn't lost. */
function LegalLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      target="_blank"
      rel="noopener"
      className="font-medium text-[#0e7c86] underline underline-offset-2 hover:no-underline"
    >
      {children}
    </Link>
  );
}
