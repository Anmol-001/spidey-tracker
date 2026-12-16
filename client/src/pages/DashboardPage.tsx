import React from 'react';
import { Alert } from '../components/ui/Alert';
import { Spinner } from '../components/ui/Spinner';
import { PageHeader } from '../components/ui/PageHeader';
import { getApiErrorMessage } from '../utils/apiError';
import { cn } from '../utils/cn';
import { withShares } from '../utils/shares';
import { useIncidentStats } from '../features/incidents/hooks/useIncidents';
import { STATUS_STYLES } from '../features/incidents/components/IncidentBadges';
import {
  CATEGORY_LABELS,
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  SEVERITY_LABELS,
  STATUS_LABELS,
  type IncidentSeverity,
  type IncidentStats,
} from '../features/incidents/incident.types';

// YYYY-MM-DD keys parse as UTC midnight, so format in UTC to keep the same calendar day
const DAY_FORMAT = new Intl.DateTimeFormat('en-IN', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const dayLabel = (date: string) => DAY_FORMAT.format(new Date(date));

/** One teal, light to dark with severity (validated as an ordinal ramp on white) */
const SEVERITY_RAMP: Record<IncidentSeverity, string> = {
  low: '#78c2b8',
  medium: '#3f9b90',
  high: '#1c776d',
  critical: '#0e4f49',
};
const BAR_TEAL = '#147a70';

/** A tooltip that appears on hover and on keyboard focus of its mark (never the only way in) */
const Tip: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => (
  <span
    role="tooltip"
    className={cn(
      'pointer-events-none absolute z-10 hidden whitespace-nowrap rounded-md bg-ink px-2.5 py-1.5 text-xs text-white shadow-lg group-hover:block group-focus-visible:block',
      className,
    )}
  >
    {children}
  </span>
);

/** Section of the dashboard: a title over a hairline, then the figure */
const Section: React.FC<{
  title: string;
  subtitle: string;
  children: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, children, className }) => (
  <section className={cn('space-y-5 border-t border-line pt-5', className)}>
    <div className="space-y-0.5">
      <h2 className="heading-display text-2xl">{title}</h2>
      <p className="text-sm text-ink-faint">{subtitle}</p>
    </div>
    {children}
  </section>
);

/** A number with its label; `hero` is the one figure the page leads with */
const Figure: React.FC<{ value: number; label: string; hint?: string; hero?: boolean }> = ({
  value,
  label,
  hint,
  hero = false,
}) => (
  <div className={cn('min-w-0', hero ? 'col-span-2 sm:col-span-1' : '')}>
    <p
      className={cn(
        'font-semibold leading-none text-ink',
        hero ? 'text-5xl sm:text-6xl' : 'text-3xl',
      )}
    >
      {value.toLocaleString('en-IN')}
    </p>
    <p className={cn('mt-2 font-medium text-ink', hero ? 'text-base' : 'text-sm')}>{label}</p>
    {hint && <p className="text-sm text-ink-faint">{hint}</p>}
  </div>
);

/**
 * Tall segmented bar: how all issues split across the three stages, each block printing
 * its share where it fits, with a legend of names and counts beneath.
 */
const StatusSplit: React.FC<{ stats: IncidentStats }> = ({ stats }) => {
  const parts = withShares(
    INCIDENT_STATUSES.map((status) => ({ status, count: stats.byStatus[status] })),
  );
  const description = parts
    .map((p) => `${STATUS_LABELS[p.status]}: ${p.count} (${p.share}%)`)
    .join(', ');

  return (
    <div className="space-y-3">
      <p className="sr-only">Issues by status. {description}.</p>
      <div className="flex h-7 gap-[2px]">
        {stats.total === 0 ? (
          <span className="h-full flex-1 rounded bg-line" />
        ) : (
          parts
            .filter((p) => p.count > 0)
            .map((p) => (
              <span
                key={p.status}
                tabIndex={0}
                role="img"
                aria-label={`${STATUS_LABELS[p.status]}: ${p.count} issues, ${p.share}%`}
                className={cn(
                  'group relative flex h-full items-center rounded px-2 text-[0.8125rem] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2',
                  STATUS_STYLES[p.status].fill,
                  p.status === 'resolved' ? 'text-white' : 'text-ink',
                )}
                style={{ flexGrow: p.count, flexBasis: 0 }}
              >
                {/* A block too narrow for its share prints none; the legend and tooltip keep it */}
                {p.share >= 8 && <span aria-hidden="true">{p.share}%</span>}
                <Tip className="bottom-full left-0 mb-2">
                  <span className="font-semibold">{p.count}</span> {STATUS_LABELS[p.status]}
                </Tip>
              </span>
            ))
        )}
      </div>
      <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-muted">
        {parts.map((p) => (
          <li key={p.status} className="inline-flex items-center gap-2">
            <span className={cn('h-2.5 w-2.5 rounded-sm', STATUS_STYLES[p.status].fill)} />
            {STATUS_LABELS[p.status]}
            <span className="font-semibold text-ink">{p.count.toLocaleString('en-IN')}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

/** Ranked bars on one baseline, value at each bar's tip */
const BarList: React.FC<{
  rows: { label: string; value: number; color: string }[];
}> = ({ rows }) => {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li
          key={r.label}
          className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] items-center gap-3 text-sm"
        >
          <span className="truncate text-ink-muted">{r.label}</span>
          <span className="flex items-center gap-2">
            {r.value > 0 && (
              <span
                className="h-3.5 rounded-r"
                style={{ width: `${(r.value / max) * 85}%`, backgroundColor: r.color }}
              />
            )}
            <span className="tabular-nums font-semibold text-ink">{r.value}</span>
          </span>
        </li>
      ))}
    </ul>
  );
};

/** Column per day; the peak is labelled, every value is in the tooltip and the table */
const DailyChart: React.FC<{ daily: IncidentStats['daily'] }> = ({ daily }) => {
  const peak = Math.max(0, ...daily.map((d) => d.reported));
  const peakIndex = peak > 0 ? daily.findIndex((d) => d.reported === peak) : -1;
  const first = daily[0];

  return (
    <div>
      <ol
        className="flex h-40 items-end gap-1 border-b border-line-strong pt-6"
        aria-label="Reported per day"
      >
        {daily.map((d, i) => (
          <li
            key={d.date}
            tabIndex={0}
            aria-label={`${dayLabel(d.date)}: ${d.reported} reported`}
            className="group relative flex h-full flex-1 justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
          >
            <span className="flex h-full w-full max-w-[24px] items-end" aria-hidden="true">
              {d.reported > 0 && (
                <span
                  className="relative w-full rounded-t transition-opacity group-hover:opacity-80"
                  style={{
                    height: `${(d.reported / Math.max(1, peak)) * 100}%`,
                    backgroundColor: BAR_TEAL,
                  }}
                >
                  {i === peakIndex && (
                    <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 text-xs font-semibold text-ink">
                      {d.reported}
                    </span>
                  )}
                </span>
              )}
            </span>
            <Tip className="bottom-full left-1/2 mb-6 -translate-x-1/2">
              {dayLabel(d.date)}: <span className="font-semibold">{d.reported}</span> reported
            </Tip>
          </li>
        ))}
      </ol>
      <div className="mt-1.5 flex justify-between text-xs text-ink-faint" aria-hidden="true">
        <span>{first && dayLabel(first.date)}</span>
        <span>Today</span>
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer text-sm text-ink-muted hover:text-ink">
          View as table
        </summary>
        <table className="mt-2 w-full text-left text-sm">
          <thead className="text-ink-muted">
            <tr>
              <th scope="col" className="py-1.5 font-medium">
                Day
              </th>
              <th scope="col" className="py-1.5 text-right font-medium">
                Reported
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line text-ink">
            {daily.map((d) => (
              <tr key={d.date}>
                <td className="py-1.5">{dayLabel(d.date)}</td>
                <td className="py-1.5 text-right">{d.reported}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
};

const WorkloadTable: React.FC<{ workload: IncidentStats['workload'] }> = ({ workload }) =>
  workload.length === 0 ? (
    <p className="text-sm text-ink-muted">
      No active field officers yet. Give someone that role on the Users page.
    </p>
  ) : (
    <table className="w-full text-[0.9375rem]">
      <thead className="text-left text-sm text-ink-muted">
        <tr className="border-b border-line">
          <th scope="col" className="pb-2 font-medium">
            Field officer
          </th>
          <th scope="col" className="pb-2 text-right font-medium">
            Active
          </th>
          <th scope="col" className="pb-2 text-right font-medium">
            Resolved
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {workload.map((w) => (
          <tr key={w.id}>
            <td className="py-2.5 font-medium text-ink">{w.username}</td>
            <td className="py-2.5 text-right font-semibold text-ink">{w.active}</td>
            <td className="py-2.5 text-right text-ink-muted">{w.resolved}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

export const DashboardPage: React.FC = () => {
  const { data: stats, isPending, isError, error } = useIncidentStats();

  return (
    <div className="mx-auto w-full max-w-page space-y-10 px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <PageHeader
        title="Dashboard"
        description="Counts across all issues. Updates live as issues are reported and worked."
      />

      {isPending ? (
        <Spinner label="Loading statistics…" />
      ) : isError ? (
        <Alert>{getApiErrorMessage(error)}</Alert>
      ) : (
        <>
          <section aria-label="Overview" className="space-y-8">
            <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-[1.6fr_1fr_1fr_1fr] sm:items-end">
              <Figure
                hero
                value={stats.byStatus.open + stats.byStatus.in_progress}
                label="Unresolved issues"
                hint="Open or in progress"
              />
              <Figure
                value={stats.unassigned}
                label="Unassigned"
                hint="Unresolved, no field officer"
              />
              <Figure value={stats.byStatus.resolved} label="Resolved" hint="Closed with proof" />
              <Figure value={stats.total} label="Reported in total" hint="All time" />
            </div>
            <StatusSplit stats={stats} />
          </section>

          <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2">
            <Section title="Reported per day" subtitle="Last 14 days">
              <DailyChart daily={stats.daily} />
            </Section>
            <Section title="Field officer workload" subtitle="Active means open or in progress">
              <WorkloadTable workload={stats.workload} />
            </Section>
            <Section title="By severity" subtitle="All issues, most severe first">
              <BarList
                rows={[...INCIDENT_SEVERITIES].reverse().map((s) => ({
                  label: SEVERITY_LABELS[s],
                  value: stats.bySeverity[s],
                  color: SEVERITY_RAMP[s],
                }))}
              />
            </Section>
            <Section title="By category" subtitle="All issues, most common first">
              <BarList
                rows={INCIDENT_CATEGORIES.map((c) => ({
                  label: CATEGORY_LABELS[c],
                  value: stats.byCategory[c],
                  color: BAR_TEAL,
                })).sort((a, b) => b.value - a.value)}
              />
            </Section>
          </div>
        </>
      )}
    </div>
  );
};
