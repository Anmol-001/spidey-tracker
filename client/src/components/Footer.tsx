import React from 'react';
import { LogoMark } from './Logo';
import { StatusIndicator } from './ui/StatusIndicator';
import { getSystemState, useHealthStatus } from '../features/health/hooks/useHealthStatus';

const STATUS_TEXT = {
  loading: 'Checking the service…',
  online: 'All systems normal',
  degraded: 'Database offline',
  offline: 'Service offline',
} as const;

export const Footer: React.FC = () => {
  const state = getSystemState(useHealthStatus());

  return (
    <footer className="mt-auto border-t border-line">
      <div className="mx-auto flex max-w-page flex-col gap-4 px-4 py-8 text-sm sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div className="flex items-start gap-3">
          <LogoMark className="h-6 w-6 shrink-0" />
          <p className="flex flex-col gap-x-3 sm:flex-row sm:items-baseline">
            <span className="font-semibold text-ink">CivicPulse</span>
            <span className="text-ink-muted">
              Report civic issues in your ward and follow them until they are fixed.
            </span>
          </p>
        </div>
        <StatusIndicator status={state} label={STATUS_TEXT[state]} />
      </div>
    </footer>
  );
};
