import React from 'react';
import { BadgeCheck, Ban, Check, CircleDashed } from 'lucide-react';
import { cn } from '../../../utils/cn';
import {
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  SEVERITY_LABELS,
  STATUS_LABELS,
  type IncidentSeverity,
  type IncidentStatus,
  type IncidentVerification,
} from '../incident.types';

/**
 * Status colours, in one place. Yellow: waiting for the ward. Teal: the ward is on it
 * (lighter) or has finished, with proof (full teal).
 */
export const STATUS_STYLES: Record<
  IncidentStatus,
  { plate: string; fill: string; hex: string; label: string }
> = {
  open: { plate: 'bg-kerb text-ink', fill: 'bg-kerb', hex: '#f5b700', label: 'text-ink' },
  in_progress: {
    plate: 'bg-brand-100 text-brand-800',
    fill: 'bg-brand-400',
    hex: '#5db4a9',
    label: 'text-brand-800',
  },
  resolved: {
    plate: 'bg-brand-600 text-white',
    fill: 'bg-brand-600',
    hex: '#147a70',
    label: 'text-brand-700',
  },
};

/** How far along the lifecycle a status is: 1, 2 or 3 of the kerb's segments */
export const statusStep = (status: IncidentStatus): number => INCIDENT_STATUSES.indexOf(status) + 1;

/** The status as a small sign plate */
export const StatusPlate: React.FC<{ status: IncidentStatus; className?: string }> = ({
  status,
  className,
}) => (
  <span
    className={cn(
      'inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded px-2 text-[0.8125rem] font-semibold stretch-semicondensed',
      STATUS_STYLES[status].plate,
      className,
    )}
  >
    {status === 'resolved' && <Check className="-ml-0.5 h-3.5 w-3.5" aria-hidden="true" />}
    {STATUS_LABELS[status]}
  </span>
);

/**
 * The kerb, small: three painted segments for Open, In progress and Resolved, filled as
 * far as the issue has got. Decorative; the status is always written beside it.
 */
export const KerbMark: React.FC<{ status: IncidentStatus; className?: string }> = ({
  status,
  className,
}) => {
  const step = statusStep(status);
  return (
    <span className={cn('inline-flex gap-0.5', className)} aria-hidden="true">
      {INCIDENT_STATUSES.map((s, i) => (
        <span
          key={s}
          className={cn(
            'h-1.5 w-3.5 rounded-sm transition-colors duration-500',
            i < step ? STATUS_STYLES[status].fill : 'bg-line',
          )}
        />
      ))}
    </span>
  );
};

/** Kerb and status word together, for list rows */
export const StatusMark: React.FC<{ status: IncidentStatus }> = ({ status }) => (
  <span className="inline-flex items-center gap-2">
    <KerbMark status={status} />
    <span className={cn('font-semibold', STATUS_STYLES[status].label)}>
      {STATUS_LABELS[status]}
    </span>
  </span>
);

/** Rising bars, one per severity step; critical turns red */
export const SeverityMeter: React.FC<{
  severity: IncidentSeverity;
  /** "High severity" instead of "High" */
  long?: boolean;
  className?: string;
}> = ({ severity, long = false, className }) => {
  const level = INCIDENT_SEVERITIES.indexOf(severity) + 1;
  const critical = severity === 'critical';
  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <span className="inline-flex items-end gap-[2px]" aria-hidden="true">
        {INCIDENT_SEVERITIES.map((s, i) => (
          <span
            key={s}
            className={cn(
              'w-[3px] rounded-[1px]',
              ['h-1.5', 'h-2', 'h-2.5', 'h-3'][i],
              i < level ? (critical ? 'bg-brick' : 'bg-ink-muted') : 'bg-line',
            )}
          />
        ))}
      </span>
      <span className={critical ? 'font-semibold text-brick' : undefined}>
        {SEVERITY_LABELS[severity]}
        {long && ' severity'}
      </span>
    </span>
  );
};

/**
 * Whether ward staff confirmed the report. `quiet` shows nothing for the default
 * (unverified) state, for dense lists.
 */
export const VerificationNote: React.FC<{
  verification: IncidentVerification;
  quiet?: boolean;
}> = ({ verification, quiet = false }) => {
  if (verification === 'verified') {
    return (
      <span className="inline-flex items-center gap-1 font-medium text-brand-700">
        <BadgeCheck className="h-4 w-4" aria-hidden="true" />
        Verified
      </span>
    );
  }
  if (verification === 'dismissed') {
    return (
      <span className="inline-flex items-center gap-1 font-medium text-brick">
        <Ban className="h-3.5 w-3.5" aria-hidden="true" />
        Dismissed
      </span>
    );
  }
  if (quiet) return null;
  return (
    <span className="inline-flex items-center gap-1 text-ink-faint">
      <CircleDashed className="h-3.5 w-3.5" aria-hidden="true" />
      Not yet verified
    </span>
  );
};
