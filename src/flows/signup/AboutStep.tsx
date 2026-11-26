import { useState, type FormEvent } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { signUpCopy } from '@/data/authCopy';

const copy = signUpCopy.about;

interface AboutStepProps {
  initialFullName: string;
  initialDisplayName: string;
  onContinue: (values: { fullName: string; displayName: string }) => void;
}

export function AboutStep({ initialFullName, initialDisplayName, onContinue }: AboutStepProps) {
  const [fullName, setFullName] = useState(initialFullName);
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [errors, setErrors] = useState<{ fullName?: string; displayName?: string }>({});

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors = {
      fullName: fullName.trim() ? undefined : copy.errors.fullName,
      displayName: displayName.trim() ? undefined : copy.errors.displayName,
    };
    setErrors(nextErrors);
    if (nextErrors.fullName || nextErrors.displayName) return;

    onContinue({ fullName: fullName.trim(), displayName: displayName.trim() });
  }

  return (
    <form noValidate onSubmit={handleSubmit}>
      <AuthHeading title={copy.title} description={copy.description} />

      <div className="flex flex-col gap-5">
        <TextField
          label={copy.fullName.label}
          autoComplete="name"
          autoFocus
          value={fullName}
          onChange={(event) => {
            setFullName(event.target.value);
            setErrors((previous) => ({ ...previous, fullName: undefined }));
          }}
          // this Suggest the first name as the public name e.g "Ngozi Okafor" → "Ngozi".
          onBlur={() => {
            const firstName = fullName.trim().split(/\s+/)[0];
            if (!displayName.trim() && firstName) setDisplayName(firstName);
          }}
          hasError={Boolean(errors.fullName)}
          helperText={errors.fullName ?? copy.fullName.helper}
        />

        <TextField
          label={copy.displayName.label}
          autoComplete="nickname"
          value={displayName}
          onChange={(event) => {
            setDisplayName(event.target.value);
            setErrors((previous) => ({ ...previous, displayName: undefined }));
          }}
          hasError={Boolean(errors.displayName)}
          helperText={errors.displayName ?? copy.displayName.helper}
        />
      </div>

      <Button type="submit" fullWidth className="mt-6">
        {copy.submit}
      </Button>
    </form>
  );
}
