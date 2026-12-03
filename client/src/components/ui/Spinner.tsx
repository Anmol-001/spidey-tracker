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
    className={cn('flex flex-1 items-center justify-center gap-2 p-10 text-slate-400', className)}
  >
    <Loader2 className="h-5 w-5 animate-spin text-spider-400" aria-hidden="true" />
    <span className="text-sm font-mono">{label}</span>
  </div>
);
