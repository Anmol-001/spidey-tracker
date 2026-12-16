import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { StatusIndicator } from '../../../components/ui/StatusIndicator';
import { getSystemState, useHealthStatus } from '../hooks/useHealthStatus';
import { HEALTH_ENDPOINT } from '../services/health.api';
import { formatDateTime } from '../../../utils/formatters';

/** Whether the API and its database answer, checked from this browser every 10 seconds */
export const HealthStatusCard: React.FC = () => {
  const query = useHealthStatus();
  const { data, isLoading, isError, refetch, isFetching, dataUpdatedAt } = query;
  const state = getSystemState(query);

  const rows = [
    {
      label: 'Server',
      status: state === 'loading' ? 'loading' : state === 'offline' ? 'offline' : 'online',
      value: isLoading ? 'Checking…' : isError ? 'Not responding' : 'Responding',
    },
    {
      label: 'Database',
      status: state === 'loading' ? 'loading' : state === 'online' ? 'online' : 'degraded',
      value:
        state === 'loading'
          ? 'Checking…'
          : state === 'online'
            ? 'Connected'
            : state === 'degraded'
              ? 'Disconnected'
              : 'Unknown',
    },
  ] as const;

  return (
    <section id="service-status" aria-labelledby="service-status-heading" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-0.5">
          <h2 id="service-status-heading" className="heading-display text-2xl">
            Service status
          </h2>
          <p className="text-sm text-ink-faint">
            Checked from this browser
            {dataUpdatedAt ? `, last at ${formatDateTime(new Date(dataUpdatedAt))}` : ''}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => refetch()} isLoading={isFetching}>
          {!isFetching && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          Check again
        </Button>
      </div>

      <dl className="grid border-t border-line sm:grid-cols-2">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-4 border-b border-line py-3 sm:pr-6 sm:even:pl-6 sm:even:pr-0"
          >
            <dt className="text-ink-muted">{row.label}</dt>
            <dd className="flex items-center gap-2 font-semibold text-ink">
              <StatusIndicator status={row.status} />
              {row.value}
            </dd>
          </div>
        ))}
      </dl>

      {isError && (
        <div className="flex items-start gap-2.5 rounded-md bg-brick-tint px-3.5 py-3 text-sm text-brick">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            The server is not responding. If you are running CivicPulse locally, start it with{' '}
            <code className="rounded bg-white/70 px-1 py-0.5 font-mono text-[0.8125rem]">
              npm run dev:server
            </code>
            .
          </span>
        </div>
      )}

      <details className="group">
        <summary className="cursor-pointer text-sm text-ink-muted hover:text-ink">
          Technical details
        </summary>
        <p className="mt-2 text-sm text-ink-muted">
          Response from{' '}
          <code className="font-mono text-[0.8125rem] text-ink">GET {HEALTH_ENDPOINT}</code>
        </p>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-ink p-4 font-mono text-xs leading-relaxed text-white/90">
          {isLoading
            ? '// Waiting for the server…'
            : isError
              ? JSON.stringify(
                  {
                    success: false,
                    message: 'Cannot connect to the backend server',
                    hint: 'Run npm run dev:server to start the backend Express server.',
                  },
                  null,
                  2,
                )
              : JSON.stringify(data, null, 2)}
        </pre>
      </details>
    </section>
  );
};
