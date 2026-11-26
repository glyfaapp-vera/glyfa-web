import { useId, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  helperText?: string;
  hasError?: boolean;
  /** Centred, spaced-out digits for one-time codes. */
  isCodeInput?: boolean;
}

/** Label-above text field, as used on every desktop auth screen. */
export function TextField({
  label,
  helperText,
  hasError = false,
  isCodeInput = false,
  disabled = false,
  className,
  id,
  'aria-describedby': ariaDescribedBy,
  ...rest
}: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helperId = `${inputId}-helper`;
  const describedBy =
    [ariaDescribedBy, helperText ? helperId : undefined].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cn('w-full', className)}>
      <label htmlFor={inputId} className="font-head mb-2 block text-[15px] font-semibold text-[#0b0f19] lg:mb-1.5 lg:text-[13px]">
        {label}
      </label>

      <input
        id={inputId}
        disabled={disabled}
        aria-invalid={hasError || undefined}
        aria-describedby={describedBy}
        inputMode={isCodeInput ? 'numeric' : undefined}
        autoComplete={isCodeInput ? 'one-time-code' : undefined}
        className={cn(
          'h-[52px] w-full rounded-[10px] border bg-white px-3.5 text-[#101828] outline-none transition duration-150',
          'placeholder:text-[#98a2b3] focus:border-2 focus:border-[#0e7c86] focus:px-[13px]',
          isCodeInput
            ? 'font-head text-center text-[19px] font-semibold tracking-[0.35em] placeholder:tracking-[0.35em] lg:text-[18px]'
            : 'font-body text-[17px] lg:text-[15px]',
          hasError
            ? 'border-2 border-[#d92d20] px-[13px] text-[#d92d20] focus:border-[#d92d20] animate-shake'
            : 'border-[#1d2939]/60',
          disabled && 'cursor-not-allowed border-transparent bg-[#eef1f5] text-[#667085]',
        )}
        {...rest}
      />

      {helperText && (
        <p
          id={helperId}
          className={cn(
            'font-body mt-[7px] text-[12.5px] leading-[1.45] lg:mt-1.5 lg:text-[12px]',
            hasError ? 'text-[#d92d20]' : 'text-[#5b6475]',
          )}
        >
          {helperText}
        </p>
      )}
    </div>
  );
}
