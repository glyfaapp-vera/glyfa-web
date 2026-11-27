import { AuthHeading } from '@/components/auth/AuthHeading';
import { ConfettiCannon } from '@/components/effects/ConfettiCannon';
import { Button } from '@/components/ui/Button';
import { ListRow, Pill } from '@/components/ui/ListRow';
import { signUpCopy } from '@/data/authCopy';

const copy = signUpCopy.ready;

interface ReadyStepProps {
  displayName: string;
  onFinish: () => void;
}

export function ReadyStep({ displayName, onFinish }: ReadyStepProps) {
  return (
    <div>
      <ConfettiCannon fireOnMount />
      <AuthHeading title={copy.title(displayName)} description={copy.description} />

      <ul className="flex flex-col gap-2.5">
        {copy.nextSteps.map((item) => (
          <li key={item.title}>
            <ListRow title={item.title} description={item.description} trailing={<Pill>{item.pill}</Pill>} />
          </li>
        ))}
      </ul>

      <Button fullWidth onClick={onFinish} className="mt-6">
        {copy.submit}
      </Button>
    </div>
  );
}
