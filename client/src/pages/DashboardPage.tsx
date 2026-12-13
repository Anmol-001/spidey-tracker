import React from 'react';
import { Card } from '../components/ui/Card';
import { Alert } from '../components/ui/Alert';
import { Spinner } from '../components/ui/Spinner';
import { getApiErrorMessage } from '../utils/apiError';
import { useIncidentStats } from '../features/incidents/hooks/useIncidents';
import {
  CATEGORY_LABELS,
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  SEVERITY_LABELS,
  STATUS_LABELS,
  type IncidentStats,
} from '../features/incidents/incident.types';

// YYYY-MM-DD keys parse as UTC midnight, so format in UTC to keep the same calendar day
const DAY_FORMAT = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const dayLabel = (date: string) => DAY_FORMAT.format(new Date(date));

const StatTile: React.FC<{ label: string; value: number; hint?: string }> = ({
  label,
  value,
  hint,
}) => (
  <Card hoverEffect={false} className="p-4">
    <div className="text-xs text-slate-600">{label}</div>
    <div className="mt-1 text-3xl font-semibold text-slate-900">{value.toLocaleString()}</div>
    {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
  </Card>
);

const Section: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  children,
}) => (
  <Card hoverEffect={false} className="space-y-4">
    <div>
      <h2 className="font-heading font-semibold text-slate-900">{title}</h2>
      <p className="text-xs text-slate-600">{subtitle}</p>
    </div>
    {children}
  </Card>
);

/** One bar per row on a shared baseline, figures in an aligned column */
const BarList: React.FC<{ rows: { label: string; value: number }[] }> = ({ rows }) => {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li
          key={r.label}
          className="grid grid-cols-[minmax(0,8rem)_1fr_2.5rem] items-center gap-3 text-sm"
        >
          <span className="truncate text-slate-700">{r.label}</span>
          <div className="h-3">
            {r.value > 0 && (
              <div
                className="h-full rounded-r bg-brand-500"
                style={{ width: `${(r.value / max) * 100}%` }}
              />
            )}
          </div>
          <span className="text-right tabular-nums text-slate-900">{r.value}</span>
        </li>
      ))}
    </ul>
  );
};

/** Column per day; the peak is labelled, every value is in the hover tooltip and the table */
const DailyChart: React.FC<{ daily: IncidentStats['daily'] }> = ({ daily }) => {
  const peak = Math.max(0, ...daily.map((d) => d.reported));
  const peakIndex = peak > 0 ? daily.findIndex((d) => d.reported === peak) : -1;
  const first = daily[0];

  return (
    <div>
      {/* Visual only: the table below is the accessible equivalent */}
      <div
        className="flex h-36 items-end gap-0.5 border-b border-slate-300 pt-5"
        aria-hidden="true"
      >
        {daily.map((d, i) => (
          <div key={d.date} className="group relative flex h-full flex-1 justify-center">
            <div className="flex h-full w-full max-w-[24px] items-end">
              {d.reported > 0 && (
                <div
                  className="relative w-full rounded-t bg-brand-500"
                  style={{ height: `${(d.reported / Math.max(1, peak)) * 100}%` }}
                >
                  {i === peakIndex && (
                    <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 text-xs tabular-nums text-slate-900">
                      {d.reported}
                    </span>
                  )}
                </div>
              )}
            </div>
            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 group-hover:block">
              {dayLabel(d.date)} · {d.reported} reported
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-slate-500" aria-hidden="true">
        <span>{first && dayLabel(first.date)}</span>
        <span>Today</span>
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer text-xs text-slate-600 hover:text-slate-800">
          View as table
        </summary>
        <table className="mt-2 w-full text-left text-xs">
          <thead className="text-slate-600">
            <tr>
              <th scope="col" className="py-1 font-medium">
                Day
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Reported
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-slate-700">
            {daily.map((d) => (
              <tr key={d.date}>
                <td className="py-1">{dayLabel(d.date)}</td>
                <td className="py-1 text-right tabular-nums">{d.reported}</td>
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
    <p className="text-sm text-slate-600">No active field officers yet.</p>
  ) : (
    <table className="w-full text-sm">
      <thead className="text-left text-xs text-slate-600">
        <tr>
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
      <tbody className="divide-y divide-slate-200">
        {workload.map((w) => (
          <tr key={w.id}>
            <td className="py-2 text-slate-900">{w.username}</td>
            <td className="py-2 text-right tabular-nums text-slate-900">{w.active}</td>
            <td className="py-2 text-right tabular-nums text-slate-600">{w.resolved}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

export const DashboardPage: React.FC = () => {
  const { data: stats, isPending, isError, error } = useIncidentStats();

  return (
    <div className="max-w-6xl w-full mx-auto px-4 py-10 space-y-6">
      <div className="space-y-1">
        <h1 className="font-heading font-bold text-2xl text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-600">
          Counts across all issues. Updates live as issues are reported and worked.
        </p>
      </div>

      {isPending ? (
        <Spinner label="Loading statistics…" />
      ) : isError ? (
        <Alert>{getApiErrorMessage(error)}</Alert>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <StatTile label="Total issues" value={stats.total} />
            {INCIDENT_STATUSES.map((s) => (
              <StatTile key={s} label={STATUS_LABELS[s]} value={stats.byStatus[s]} />
            ))}
            <StatTile
              label="Unassigned"
              value={stats.unassigned}
              hint="Unresolved, no field officer"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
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
                }))}
              />
            </Section>
            <Section title="By category" subtitle="All issues, most common first">
              <BarList
                rows={INCIDENT_CATEGORIES.map((c) => ({
                  label: CATEGORY_LABELS[c],
                  value: stats.byCategory[c],
                })).sort((a, b) => b.value - a.value)}
              />
            </Section>
          </div>
        </>
      )}
    </div>
  );
};
