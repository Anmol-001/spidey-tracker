import React, { forwardRef, useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../utils/cn';
import { FIELD_CLASS, FIELD_ERROR_CLASS, FieldFrame, useFieldIds, type FieldProps } from './Input';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement>, FieldProps {}

/** Native select (the phone's own picker on mobile) in the field style */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, hint, className, id, children, ...props }, ref) => {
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
        <div className="relative">
          <select
            ref={ref}
            id={fieldId}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={cn(
              FIELD_CLASS,
              'h-10 appearance-none pr-9',
              error && FIELD_ERROR_CLASS,
              className,
            )}
            {...props}
          >
            {children}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
        </div>
      </FieldFrame>
    );
  },
);

Select.displayName = 'Select';

export interface InlineSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  /** Marks the control as narrowing the results (a filter that is not on its default) */
  active?: boolean;
}

/**
 * Compact select with its label inside the control, for filter rows and toolbars:
 * "Status  All ⌄". The label stays a real <label>, so it names the select.
 */
export const InlineSelect: React.FC<InlineSelectProps> = ({
  label,
  active = false,
  className,
  id,
  children,
  ...props
}) => {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <div
      className={cn(
        'relative inline-flex h-9 items-center rounded-md border bg-white transition-colors focus-within:ring-2 focus-within:ring-brand-600 focus-within:ring-offset-2',
        active ? 'border-brand-600 bg-brand-50' : 'border-line-strong hover:border-ink-muted',
        className,
      )}
    >
      <label htmlFor={fieldId} className="shrink-0 pl-3 pr-1.5 text-sm text-ink-muted">
        {label}
      </label>
      <select
        id={fieldId}
        className="h-full min-w-0 flex-1 cursor-pointer appearance-none truncate bg-transparent pr-8 text-sm font-semibold text-ink [field-sizing:content] focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 h-4 w-4 text-ink-muted"
        aria-hidden="true"
      />
    </div>
  );
};
