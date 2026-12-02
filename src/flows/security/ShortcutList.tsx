import { ListRow } from '@/components/ui/ListRow';
import { Switch } from '@/components/ui/Switch';
import { shortcutCopy } from '@/data/securityCopy';
import { cn } from '@/lib/cn';
import type { ShortcutKind } from '@/services/securityTypes';

const KINDS: readonly ShortcutKind[] = ['passkey', 'google', 'apple'];

interface ShortcutListProps {
  values: Record<ShortcutKind, boolean>;
  /** false: the passkey row is greyed out with "Not available on this device" */
  passkeyAvailable: boolean;
  busy: ShortcutKind | null;
  onChange: (kind: ShortcutKind, enabled: boolean) => void;
}

// design: rows turn cream with a dark switch when on
export function ShortcutList({ values, passkeyAvailable, busy, onChange }: ShortcutListProps) {
  return (
    <ul className="flex flex-col gap-2.5">
      {KINDS.map((kind) => {
        const unavailable = kind === 'passkey' && !passkeyAvailable;
        const copy = shortcutCopy[kind];
        return (
          <li key={kind}>
            <ListRow
              title={copy.title}
              description={unavailable ? shortcutCopy.passkey.unavailable : copy.description}
              className={cn('transition-colors duration-200', values[kind] && !unavailable && 'border-[#e8e2a8] bg-[#fefde8]')}
              trailing={
                <Switch
                  checked={values[kind] && !unavailable}
                  disabled={unavailable || busy !== null}
                  aria-busy={busy === kind || undefined}
                  label={shortcutCopy.toggle(copy.title)}
                  onChange={(enabled) => onChange(kind, enabled)}
                />
              }
            />
          </li>
        );
      })}
    </ul>
  );
}
