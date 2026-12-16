import React from 'react';
import { cn } from '../../../utils/cn';
import { formatDay } from '../../../utils/formatters';
import { INCIDENT_STATUSES, type IncidentDetail, type IncidentStatus } from '../incident.types';
import { STATUS_STYLES, statusStep } from './IncidentBadges';

export interface KerbStage {
  label: string;
  detail?: React.ReactNode;
}

export interface KerbStagesProps {
  /** Fills the kerb as far as this status, in its colour */
  status?: IncidentStatus;
  /** `legend` paints every segment in its own status colour (the landing page key) */
  mode?: 'progress' | 'legend';
  stages: [KerbStage, KerbStage, KerbStage];
  /** Paint the segments in one after another (the landing page's opening moment) */
  animate?: boolean;
  /** `lg`: the landing page's key, with a sentence per stage (stacks on phones) */
  size?: 'md' | 'lg';
  className?: string | undefined;
  label?: string;
}

/**
 * The kerb, large: one painted segment per stage of an issue's life, Open, In progress
 * and Resolved, with what happened at each stage written underneath.
 */
export const KerbStages: React.FC<KerbStagesProps> = ({
  status = 'open',
  mode = 'progress',
  stages,
  animate = false,
  size = 'md',
  className,
  label = 'Progress',
}) => {
  const step = statusStep(status);
  const large = size === 'lg';

  return (
    <ol
      aria-label={label}
      className={cn(
        large
          ? 'grid grid-cols-1 gap-8 sm:grid-cols-3 sm:gap-3'
          : 'grid grid-cols-3 gap-1.5 sm:gap-2',
        className,
      )}
    >
      {INCIDENT_STATUSES.map((stageStatus, i) => {
        const reached = mode === 'legend' || i < step;
        const fill =
          mode === 'legend' ? STATUS_STYLES[stageStatus].fill : STATUS_STYLES[status].fill;
        const stage = stages[i]!;
        return (
          <li
            key={stageStatus}
            aria-current={mode === 'progress' && i === step - 1 ? 'step' : undefined}
            className="min-w-0"
          >
            <span
              className={cn('block overflow-hidden rounded-sm bg-line', large ? 'h-2.5' : 'h-2')}
            >
              {reached && (
                <span
                  className={cn(
                    'block h-full origin-left transition-colors duration-500',
                    fill,
                    animate && 'animate-kerb-fill',
                  )}
                  style={animate ? { animationDelay: `${180 + i * 260}ms` } : undefined}
                />
              )}
            </span>
            <p
              className={cn(
                large
                  ? 'heading-display mt-5 text-2xl'
                  : 'mt-2.5 text-sm font-semibold leading-snug',
                reached ? 'text-ink' : 'text-ink-faint',
              )}
            >
              {stage.label}
            </p>
            {stage.detail && (
              <div
                className={cn(
                  large
                    ? 'mt-2 max-w-[22rem] leading-relaxed text-ink-muted'
                    : 'mt-0.5 text-sm leading-snug text-ink-faint',
                )}
              >
                {stage.detail}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
};

/** When the issue entered each stage of its current cycle (a reopen starts a new cycle) */
export function stageDates(incident: IncidentDetail): {
  opened: string;
  reopened: boolean;
  started: string | null;
  resolved: string | null;
} {
  let opened = incident.createdAt;
  let reopened = false;
  let started: string | null = null;
  let resolved: string | null = null;
  for (const entry of incident.history) {
    if (entry.action !== 'status_changed') continue;
    if (entry.toStatus === 'open') {
      opened = entry.at;
      reopened = true;
      started = null;
      resolved = null;
    } else if (entry.toStatus === 'in_progress') {
      started = entry.at;
      resolved = null;
    } else if (entry.toStatus === 'resolved') {
      resolved = entry.at;
    }
  }
  return { opened, reopened, started, resolved };
}

/** The kerb for one issue, with the date of each stage it reached */
export const IncidentKerb: React.FC<{ incident: IncidentDetail; className?: string }> = ({
  incident,
  className,
}) => {
  const { opened, reopened, started, resolved } = stageDates(incident);
  const step = statusStep(incident.status);
  const waiting = incident.assignedTo ? 'Field officer assigned' : 'Not assigned yet';

  return (
    <KerbStages
      className={className}
      status={incident.status}
      stages={[
        { label: reopened ? 'Reopened' : 'Reported', detail: formatDay(opened) },
        {
          label: 'Work started',
          detail: started ? formatDay(started) : step === 1 ? waiting : 'Skipped',
        },
        {
          label: 'Resolved',
          detail: resolved ? formatDay(resolved) : 'Closes with an after photo',
        },
      ]}
    />
  );
};
