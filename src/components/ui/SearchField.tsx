import { useId, useRef } from 'react';
import { listCopy } from '@/data/listCopy';
import { cn } from '@/lib/cn';

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** read out and shown as the placeholder */
  label: string;
  className?: string;
}

// DESIGN-PENDING: same box as TextField, with a magnifier and a clear button
export function SearchField({ value, onChange, label, className }: SearchFieldProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div role="search" className={cn('relative w-full', className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-[#5b6475] lg:size-4"
      >
        <circle cx="8.5" cy="8.5" r="5.75" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="m13 13 4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <input
        ref={inputRef}
        id={id}
        type="search"
        value={value}
        placeholder={label}
        autoComplete="off"
        enterKeyHint="search"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && value) {
            event.preventDefault();
            onChange('');
          }
        }}
        className={cn(
          'font-body h-12 w-full rounded-[10px] border border-[#1d2939]/60 bg-white pr-11 pl-10 text-[16px] text-[#101828] outline-none transition duration-150 lg:h-11 lg:pl-9 lg:text-[14px]',
          'placeholder:text-[#98a2b3] focus:border-2 focus:border-[#0e7c86] focus:pr-[43px] focus:pl-[39px] lg:focus:pl-[35px]',
          // the browser's own clear cross would sit next to ours
          '[&::-webkit-search-cancel-button]:appearance-none',
        )}
      />
      {value && (
        <button
          type="button"
          aria-label={listCopy.clearSearch}
          onClick={() => {
            onChange('');
            inputRef.current?.focus();
          }}
          className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-[#5b6475] transition-colors hover:bg-[#fdffe3] hover:text-[#0b0f19] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19]"
        >
          <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5">
            <path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      )}
    </div>
  );
}
