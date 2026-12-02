import { useState, type FormEvent } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { businessCopy } from '@/data/businessCopy';
import type { BusinessLocation } from '@/services/businessTypes';
import { StepActions, stepRootClass } from '../shared/StepActions';

const copy = businessCopy.location;

interface LocationStepProps {
  initialValue: BusinessLocation | null;
  onSave: (location: BusinessLocation) => void;
  onCancel: () => void;
}

// TODO(pm): sign-up picks a state from a list, this is a free-text area. needs one format
export function LocationStep({ initialValue, onSave, onCancel }: LocationStepProps) {
  const [area, setArea] = useState(initialValue?.area ?? '');
  const [landmark, setLandmark] = useState(initialValue?.landmark ?? '');
  const [areaError, setAreaError] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!area.trim()) {
      setAreaError(true);
      return;
    }
    onSave({ area: area.trim(), landmark: landmark.trim() });
  }

  return (
    <form noValidate onSubmit={handleSubmit} className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />

      <div className="flex flex-col gap-5">
        <TextField
          label={copy.areaLabel}
          autoComplete="address-level2"
          autoFocus
          maxLength={60}
          value={area}
          onChange={(event) => {
            setArea(event.target.value);
            setAreaError(false);
          }}
          hasError={areaError}
          helperText={areaError ? copy.areaError : copy.areaHelper}
        />
        <TextField
          label={copy.landmarkLabel}
          placeholder={copy.landmarkPlaceholder}
          autoComplete="street-address"
          maxLength={120}
          value={landmark}
          onChange={(event) => setLandmark(event.target.value)}
          helperText={copy.landmarkHelper}
        />
      </div>

      <Callout tone="notice" title={copy.shownTitle} className="mt-5">
        {copy.shownBody}
      </Callout>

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
