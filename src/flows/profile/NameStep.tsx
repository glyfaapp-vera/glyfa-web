import { useState, type FormEvent } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { businessCopy } from '@/data/businessCopy';
import { BUSINESS_NAME_MAX_LENGTH } from '@/services/businessTypes';
import { validateBusinessName } from './profileRules';
import { StepActions, stepRootClass } from '../shared/StepActions';

const copy = businessCopy.name;

interface NameStepProps {
  initialValue: string;
  onSave: (name: string) => void;
  onCancel: () => void;
}

export function NameStep({ initialValue, onSave, onCancel }: NameStepProps) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);
  const isEmpty = !value.trim();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = validateBusinessName(value);
    if (problem) {
      setError(problem === 'empty' ? copy.errors.empty : copy.errors.tooLong);
      return;
    }
    onSave(value.trim());
  }

  return (
    <form noValidate onSubmit={handleSubmit} className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />

      <TextField
        label={copy.label}
        placeholder={copy.placeholder}
        autoComplete="organization"
        autoFocus
        maxLength={BUSINESS_NAME_MAX_LENGTH}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          // design: emptying the field turns it red with the message
          setError(event.target.value.trim() ? null : copy.errors.empty);
        }}
        hasError={Boolean(error)}
        helperText={error ?? copy.helper}
      />

      {/* design: Save is disabled while the field is empty */}
      <StepActions>
        <Button type="submit" fullWidth disabled={isEmpty}>
          {copy.submit}
        </Button>
        <TextLink onClick={onCancel} className="mt-1">
          {businessCopy.cancel}
        </TextLink>
      </StepActions>
    </form>
  );
}
