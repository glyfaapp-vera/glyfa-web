import { useId, useState, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface FloatingInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'placeholder'> {
  label: string;
  helperText?: string;
  hasError?: boolean;
  isCodeInput?: boolean;
}

export function FloatingInput({
  label,
  helperText,
  hasError = false,
  isCodeInput = false,
  disabled = false,
  value,
  defaultValue,
  onChange,
  onFocus,
  onBlur,
  className,
  id,
  'aria-describedby': ariaDescribedBy,
  ...rest
}: FloatingInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helperId = `${inputId}-helper`;

  const [isFocused, setIsFocused] = useState(false);

  // Works for both controlled (value) and uncontrolled (defaultValue) usage.
  const isControlled = value !== undefined;
  const [typedHasValue, setTypedHasValue] = useState(
    () => String(defaultValue ?? '').length > 0,
  );
  const hasValue = isControlled ? String(value).length > 0 : typedHasValue;
  const isFloated = isFocused || hasValue;

  const describedBy =
    [ariaDescribedBy, helperText ? helperId : undefined].filter(Boolean).join(' ') ||
    undefined;

  let frameClasses = 'border-[#1d2939] bg-white';
  let labelClasses = isFocused ? 'text-[#0e7c86]' : 'text-[#344054]';

  if (disabled) {
    frameClasses = 'border-[#e4e7ec] bg-[#eef1f5]';
    labelClasses = 'text-[#667085]';
  } else if (hasError) {
    frameClasses = 'border-2 border-[#d92d20] bg-white animate-shake';
    labelClasses = 'text-[#d92d20]';
  } else if (isFocused) {
    frameClasses = 'border-2 border-[#0e7c86] bg-white';
  }

  return (
    <div className={cn('w-full', className)}>
      <div
        className={cn(
          'relative flex h-[52px] items-center rounded-[10px] border px-4 transition duration-150',
          frameClasses,
        )}
      >
        <label
          htmlFor={inputId}
          className={cn(
            'font-head pointer-events-none absolute left-3 rounded px-1.5 transition-all duration-200',
            disabled ? 'bg-[#eef1f5]' : 'bg-white',
            labelClasses,
            isFloated
              ? '-top-2.5 text-[12px] font-semibold'
              : cn(
                  'top-1/2 -translate-y-1/2 text-[15px] font-medium',
                  // this Keeps red/disabled colours when the field is empty.
                  !hasError && !disabled && 'text-[#5b6475]',
                ),
          )}
        >
          {label}
        </label>

        <input
          id={inputId}
          disabled={disabled}
          value={value}
          defaultValue={defaultValue}
          aria-invalid={hasError || undefined}
          aria-describedby={describedBy}
          inputMode={isCodeInput ? 'numeric' : undefined}
          autoComplete={isCodeInput ? 'one-time-code' : undefined}
          onChange={(event) => {
            if (!isControlled) setTypedHasValue(event.target.value.length > 0);
            onChange?.(event);
          }}
          onFocus={(event) => {
            setIsFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setIsFocused(false);
            onBlur?.(event);
          }}
          className={cn(
            'w-full bg-transparent text-[#101828] outline-none disabled:cursor-not-allowed disabled:text-[#667085]',
            isCodeInput
              ? 'font-head text-center text-[19px] font-semibold tracking-[0.35em]'
              : 'font-body text-[16px]',
          )}
          {...rest}
        />
      </div>

      {helperText && (
        <p
          id={helperId}
          className={cn(
            'font-body mt-1.5 text-[12.5px] leading-[1.45]',
            hasError ? 'text-[#d92d20]' : 'text-[#5b6475]',
          )}
        >
          {helperText}
        </p>
      )}
    </div>
  );
}