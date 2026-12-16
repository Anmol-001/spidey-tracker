import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
}

export interface SegmentedControlProps<T extends string> {
  label: string;
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/** Two or three mutually exclusive views, as toggle buttons in one frame */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>): React.ReactElement {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'inline-flex h-9 rounded-md border border-line-strong bg-white p-0.5',
        className,
      )}
    >
      {options.map(({ value: option, label: optionLabel, icon: Icon }) => {
        const selected = option === value;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded px-3 text-sm font-semibold transition-colors',
              selected ? 'bg-ink text-white' : 'text-ink-muted hover:bg-mist hover:text-ink',
            )}
          >
            {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
            {optionLabel}
          </button>
        );
      })}
    </div>
  );
}
