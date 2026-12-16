import React, { forwardRef, useId } from 'react';
import { cn } from '../../utils/cn';

/** Shared control styling for Input, Select and Textarea */
export const FIELD_CLASS =
  'w-full rounded-md border border-line-strong bg-white px-3 text-[0.9375rem] text-ink placeholder:text-ink-faint transition-colors hover:border-ink-muted focus-visible:border-brand-600 disabled:cursor-not-allowed disabled:bg-mist disabled:opacity-70';
export const FIELD_ERROR_CLASS = 'border-brick hover:border-brick focus-visible:ring-brick';
export const LABEL_CLASS = 'text-sm font-medium text-ink';
export const ERROR_TEXT_CLASS = 'text-sm text-brick';
export const HINT_TEXT_CLASS = 'text-sm text-ink-faint';

export interface FieldProps {
  label: string;
  error?: string | undefined;
  /** One line under the label that helps fill the field in */
  hint?: string | undefined;
}

/** Label, hint and error wiring shared by every form control */
export function useFieldIds(id: string | undefined, error?: string, hint?: string) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const errorId = `${fieldId}-error`;
  const hintId = `${fieldId}-hint`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;
  return { fieldId, errorId, hintId, describedBy };
}

export const FieldFrame: React.FC<
  FieldProps & { fieldId: string; errorId: string; hintId: string; children: React.ReactNode }
> = ({ label, error, hint, fieldId, errorId, hintId, children }) => (
  <div className="flex flex-col gap-1.5">
    <label htmlFor={fieldId} className={LABEL_CLASS}>
      {label}
    </label>
    {hint && (
      <p id={hintId} className={cn(HINT_TEXT_CLASS, '-mt-1')}>
        {hint}
      </p>
    )}
    {children}
    {error && (
      <p id={errorId} className={ERROR_TEXT_CLASS}>
        {error}
      </p>
    )}
  </div>
);

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement>, FieldProps {}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, className, id, ...props }, ref) => {
    const { fieldId, errorId, hintId, describedBy } = useFieldIds(id, error, hint);

    return (
      <FieldFrame
        label={label}
        error={error}
        hint={hint}
        fieldId={fieldId}
        errorId={errorId}
        hintId={hintId}
      >
        <input
          ref={ref}
          id={fieldId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(FIELD_CLASS, 'h-10', error && FIELD_ERROR_CLASS, className)}
          {...props}
        />
      </FieldFrame>
    );
  },
);

Input.displayName = 'Input';
