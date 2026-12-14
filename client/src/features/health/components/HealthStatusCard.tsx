import React from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, Server, XCircle } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { StatusIndicator } from '../../../components/ui/StatusIndicator';
import { getSystemState, useHealthStatus } from '../hooks/useHealthStatus';
import { HEALTH_ENDPOINT } from '../services/health.api';

const TILE = 'rounded-lg border border-slate-200 bg-slate-50 p-3.5 flex flex-col';

export const HealthStatusCard: React.FC = () => {
  const query = useHealthStatus();
  const { data, isLoading, isError, refetch, isFetching, dataUpdatedAt } = query;
  const state = getSystemState(query);

  return (
    <Card id="service-status" hoverEffect={false}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-brand-50 text-brand-700">
            <Server className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-heading font-semibold text-lg text-slate-900">Service status</h2>
            <p className="text-xs text-slate-500">Checked live against the CivicPulse server</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {state === 'loading' ? (
            <Badge variant="info">Checking…</Badge>
          ) : state === 'offline' ? (
            <Badge variant="danger">
              <XCircle className="h-3 w-3" aria-hidden="true" />
              Service offline
            </Badge>
          ) : state === 'degraded' ? (
            <Badge variant="warning">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              Database offline
            </Badge>
          ) : (
            <Badge variant="success">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              All systems normal
            </Badge>
          )}

          <Button
            variant="secondary"
            size="sm"
            onClick={() => refetch()}
            isLoading={isFetching}
            title="Check the service again"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Check again</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5">
        <div className={TILE}>
          <span className="text-xs text-slate-500">Server</span>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-800">
              {isLoading ? 'Checking…' : isError ? 'Not responding' : 'Responding'}
            </span>
            <StatusIndicator
              status={state === 'loading' ? 'loading' : state === 'offline' ? 'offline' : 'online'}
            />
          </div>
        </div>

        <div className={TILE}>
          <span className="text-xs text-slate-500">Database</span>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-800">
              {state === 'loading'
                ? 'Checking…'
                : state === 'online'
                  ? 'Connected'
                  : state === 'degraded'
                    ? 'Disconnected'
                    : 'Unknown'}
            </span>
            <StatusIndicator
              status={state === 'loading' ? 'loading' : state === 'online' ? 'online' : 'degraded'}
            />
          </div>
        </div>

        <div className={TILE}>
          <span className="text-xs text-slate-500">Last checked</span>
          <span className="mt-1 text-sm font-semibold text-slate-800">
            {dataUpdatedAt ? new Date(dataUpdatedAt).toLocaleTimeString('en-IN') : '—'}
          </span>
        </div>
      </div>

      <details className="mt-5 group">
        <summary className="cursor-pointer text-xs font-medium text-slate-500 hover:text-slate-700">
          Technical details
        </summary>
        <p className="mt-2 text-xs text-slate-500">
          Response from <code className="font-mono text-slate-700">GET {HEALTH_ENDPOINT}</code>
        </p>
        <pre className="mt-2 text-xs font-mono bg-slate-900 text-slate-100 p-3 rounded-lg overflow-x-auto">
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

      {isError && (
        <div className="mt-4 flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" aria-hidden="true" />
          <span>
            The server is not responding. If you are running CivicPulse locally, start it with{' '}
            <code className="font-mono bg-red-100 px-1 py-0.5 rounded">npm run dev:server</code>.
          </span>
        </div>
      )}
    </Card>
  );
};
