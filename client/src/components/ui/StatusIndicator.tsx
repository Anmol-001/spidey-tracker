import React from 'react';
import { cn } from '../../utils/cn';

export interface StatusIndicatorProps {
  status: 'online' | 'offline' | 'degraded' | 'loading';
  label?: string;
  className?: string;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({ status, label, className }) => {
  const statusStyles = {
    online: 'bg-emerald-500',
    offline: 'bg-red-500',
    degraded: 'bg-amber-500',
    loading: 'bg-sky-500 animate-pulse',
  };

  const ringStyles = {
    online: 'bg-emerald-400/40',
    offline: 'bg-red-400/40',
    degraded: 'bg-amber-400/40',
    loading: 'bg-sky-400/40',
  };

  return (
    <div className={cn('inline-flex items-center gap-2', className)}>
      <span className="relative flex h-2.5 w-2.5">
        <span
          className={cn(
            'animate-ping-slow absolute inline-flex h-full w-full rounded-full opacity-75',
            ringStyles[status],
          )}
        />
        <span
          className={cn('relative inline-flex rounded-full h-2.5 w-2.5', statusStyles[status])}
        />
      </span>
      {label && <span className="text-xs font-medium text-slate-600">{label}</span>}
    </div>
  );
};
