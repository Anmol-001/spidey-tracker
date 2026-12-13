import React from 'react';
import { Alert } from '../components/ui/Alert';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Spinner';
import { useSystemMetrics } from '../features/health/hooks/useSystemMetrics';
import { formatDateTime, formatUptime } from '../utils/formatters';

const megabytes = (bytes: number) => `${Math.round(bytes / 1024 / 1024).toLocaleString()} MB`;

export const AdminSystemPage: React.FC = () => {
  const metrics = useSystemMetrics();

  return (
    <div className="max-w-5xl w-full mx-auto px-4 py-10 space-y-6">
      <div className="space-y-1">
        <h1 className="font-heading font-bold text-2xl text-slate-900">System</h1>
        <p className="text-sm text-slate-600">
          Live readings from the server, updated every few seconds.
        </p>
      </div>

      {!metrics ? (
        <Spinner label="Waiting for live readings…" />
      ) : (
        <>
          {metrics.status === 'degraded' && <Alert>The database is not answering.</Alert>}
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3">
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
              <Card key={tile.label} hoverEffect={false} className="p-4">
                <dt className="text-xs text-slate-600">{tile.label}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                  {tile.value}
                </dd>
              </Card>
            ))}
          </dl>
          <p className="text-xs text-slate-500">Last reading at {formatDateTime(metrics.at)}</p>
        </>
      )}
    </div>
  );
};
