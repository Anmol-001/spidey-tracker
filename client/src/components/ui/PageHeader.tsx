import React from 'react';
import { cn } from '../../utils/cn';

export interface PageHeaderProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Buttons or links that act on the whole page, aligned to the title */
  actions?: React.ReactNode;
  /** Small line above the title, e.g. a back link */
  before?: React.ReactNode;
  className?: string;
}

/** The title block every page opens with */
export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  actions,
  before,
  className,
}) => (
  <header className={cn('space-y-3', className)}>
    {before}
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-2">
        <h1 className="heading-display text-3xl sm:text-4xl">{title}</h1>
        {description && <p className="max-w-reading text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  </header>
);
