import React, { forwardRef, useId } from 'react';
import { cn } from '../../utils/cn';

/** Shared control styling for Input, Select and Textarea */
export const FIELD_CLASS =
  'w-full rounded-lg bg-dark-950/80 border border-dark-700 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 transition-colors focus:outline-none focus:ring-2 focus:ring-spider-500/60 focus:border-spider-500/60';
export const FIELD_ERROR_CLASS = 'border-red-500/60 focus:ring-red-500/60';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string | undefined;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, className, id, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const errorId = `${inputId}-error`;

    return (
      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="text-xs font-medium text-slate-300">
          {label}
        </label>
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn(FIELD_CLASS, error && FIELD_ERROR_CLASS, className)}
          {...props}
        />
        {error && (
          <p id={errorId} className="text-xs text-red-400">
            {error}
          </p>
        )}
      </div>
    );
  },
);

Input.displayName = 'Input';
