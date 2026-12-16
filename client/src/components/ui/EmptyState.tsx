import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  children?: React.ReactNode;
  /** What to do next: a button or link */
  action?: React.ReactNode;
  className?: string;
}

/** An empty list is an invitation to act: say why it is empty and what to do */
export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  children,
  action,
  className,
}) => (
  <div className={cn('flex flex-col items-start gap-3 py-12', className)}>
    {Icon && (
      <span className="flex h-10 w-10 items-center justify-center rounded-md bg-mist text-ink-muted">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
    )}
    <div className="space-y-1">
      <h2 className="heading-display text-2xl">{title}</h2>
      {children && <div className="max-w-reading text-ink-muted">{children}</div>}
    </div>
    {action && <div className="pt-1">{action}</div>}
  </div>
);
