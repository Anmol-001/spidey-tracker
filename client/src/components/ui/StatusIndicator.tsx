import React from 'react';
import { cn } from '../../utils/cn';

export interface StatusIndicatorProps {
  status: 'online' | 'offline' | 'degraded' | 'loading';
  label?: string;
  className?: string;
}

const DOT = {
  online: 'bg-brand-500',
  offline: 'bg-brick',
  degraded: 'bg-kerb',
  loading: 'bg-line-strong animate-pulse',
};

/** A small dot beside a word: the word carries the meaning, the dot is a glance cue */
export const StatusIndicator: React.FC<StatusIndicatorProps> = ({ status, label, className }) => (
  <span className={cn('inline-flex items-center gap-2', className)}>
    <span className={cn('h-2 w-2 shrink-0 rounded-full', DOT[status])} aria-hidden="true" />
    {label && <span className="text-sm text-ink-muted">{label}</span>}
  </span>
);
