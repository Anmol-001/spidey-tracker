import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface SpinnerProps {
  label?: string;
  className?: string;
}

export const Spinner: React.FC<SpinnerProps> = ({ label = 'Loading…', className }) => (
  <div
    role="status"
    className={cn(
      'flex flex-1 items-center justify-center gap-2.5 px-6 py-16 text-ink-muted',
      className,
    )}
  >
    <Loader2 className="h-5 w-5 animate-spin text-brand-600" aria-hidden="true" />
    <span className="text-sm">{label}</span>
  </div>
);
