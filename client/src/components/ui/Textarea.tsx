import React, { forwardRef } from 'react';
import { cn } from '../../utils/cn';
import { FIELD_CLASS, FIELD_ERROR_CLASS, FieldFrame, useFieldIds, type FieldProps } from './Input';

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement>, FieldProps {}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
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
        <textarea
          ref={ref}
          id={fieldId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(FIELD_CLASS, 'py-2 leading-relaxed', error && FIELD_ERROR_CLASS, className)}
          {...props}
        />
      </FieldFrame>
    );
  },
);

Textarea.displayName = 'Textarea';
