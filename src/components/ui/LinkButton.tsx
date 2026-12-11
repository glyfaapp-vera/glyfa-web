import type { ButtonIconName } from './ButtonIcon';
import { cn } from '@/lib/cn';
import { ButtonIcon } from './ButtonIcon';
import { TextLink } from './TextLink';

/** the design's text-link Button/With icon: teal, 40px tall. pass a "-link" icon so it's teal too */
export function LinkButton({
  icon,
  onClick,
  disabled,
  className,
  children,
}: {
  icon?: ButtonIconName;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
  children: string;
}) {
  return (
    <TextLink onClick={onClick} disabled={disabled} className={cn('inline-flex h-10 items-center justify-center gap-2 text-[#007782] lg:text-[14px]', className)}>
      {icon && <ButtonIcon name={icon} />}
      {children}
    </TextLink>
  );
}
