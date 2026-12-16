import React from 'react';
import { Alert } from '../components/ui/Alert';
import { Spinner } from '../components/ui/Spinner';
import { PageHeader } from '../components/ui/PageHeader';
import { HealthStatusCard } from '../features/health/components/HealthStatusCard';
import { useSystemMetrics } from '../features/health/hooks/useSystemMetrics';
import { formatDateTime, formatUptime } from '../utils/formatters';

const megabytes = (bytes: number) => `${Math.round(bytes / 1024 / 1024).toLocaleString()} MB`;

export const AdminSystemPage: React.FC = () => {
  const metrics = useSystemMetrics();

  return (
    <div className="mx-auto w-full max-w-page space-y-12 px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <PageHeader
        title="System"
        description="Live readings from the server, updated every few seconds."
      />

      <section aria-labelledby="readings-heading" className="space-y-5">
        <h2 id="readings-heading" className="heading-display text-2xl">
          Live readings
        </h2>
        {!metrics ? (
          <Spinner label="Waiting for live readings…" className="justify-start px-0 py-6" />
        ) : (
          <>
            {metrics.status === 'degraded' && <Alert>The database is not answering.</Alert>}
            <dl className="grid grid-cols-2 gap-x-6 gap-y-8 border-t border-line pt-6 sm:grid-cols-3">
              {[
                {
                  label: 'Database response',
                  value:
                    metrics.databaseLatencyMs === null
                      ? 'Unavailable'
                      : `${metrics.databaseLatencyMs} ms`,
                },
                {
                  label: 'Event loop busy',
                  value: `${Math.round(metrics.eventLoopUtilization * 100)}%`,
                },
                { label: 'Live connections', value: metrics.liveConnections.toLocaleString() },
                { label: 'Memory (process)', value: megabytes(metrics.memoryRssBytes) },
                { label: 'Memory (JS heap)', value: megabytes(metrics.heapUsedBytes) },
                { label: 'Uptime', value: formatUptime(metrics.uptime) },
              ].map((tile) => (
                <div key={tile.label} className="min-w-0">
                  <dt className="text-sm text-ink-muted">{tile.label}</dt>
                  <dd className="mt-1 text-3xl font-semibold text-ink">{tile.value}</dd>
                </div>
              ))}
            </dl>
            <p className="text-sm text-ink-faint">Last reading at {formatDateTime(metrics.at)}</p>
          </>
        )}
      </section>

      <HealthStatusCard />
    </div>
  );
};
