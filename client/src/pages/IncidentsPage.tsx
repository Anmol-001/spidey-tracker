import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Button, buttonClass } from '../components/ui/Button';
import { Alert } from '../components/ui/Alert';
import { Spinner } from '../components/ui/Spinner';
import { Select } from '../components/ui/Select';
import { Pagination } from '../components/ui/Pagination';
import { getApiErrorMessage } from '../utils/apiError';
import { useAuth } from '../features/auth/hooks/useAuth';
import { useIncidents } from '../features/incidents/hooks/useIncidents';
import { IncidentListItem } from '../features/incidents/components/IncidentListItem';
import { IncidentsMapView } from '../features/incidents/components/IncidentsMapView';
import {
  IncidentFiltersBar,
  type FilterKey,
} from '../features/incidents/components/IncidentFiltersBar';
import {
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_SORTS,
  INCIDENT_STATUSES,
  INCIDENT_VERIFICATIONS,
  SORT_LABELS,
  type IncidentFilters,
} from '../features/incidents/incident.types';

/** Returns the param only if it is one of the allowed values (URLs are user input) */
function pick<T extends string>(value: string | null, allowed: readonly T[]): T | undefined {
  return allowed.find((a) => a === value);
}

export const IncidentsPage: React.FC = () => {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();

  const status = pick(params.get('status'), INCIDENT_STATUSES);
  const verification = pick(params.get('verification'), INCIDENT_VERIFICATIONS);
  const category = pick(params.get('category'), INCIDENT_CATEGORIES);
  const severity = pick(params.get('severity'), INCIDENT_SEVERITIES);
  const page = Math.max(1, Number.parseInt(params.get('page') ?? '', 10) || 1);
  const sort = pick(params.get('sort'), INCIDENT_SORTS) ?? 'newest';
  const scopeOptions = [
    { value: 'reported', label: 'Reported by me' },
    ...(user?.role === 'responder' ? [{ value: 'assigned', label: 'Assigned to me' }] : []),
  ];
  const scope = scopeOptions.find((o) => o.value === params.get('scope'))?.value;
  const isMapView = params.get('view') === 'map';

  const filters: IncidentFilters = {
    ...(status && { status }),
    ...(verification && { verification }),
    ...(category && { category }),
    ...(severity && { severity }),
    ...(user && scope === 'reported' && { createdBy: user.id }),
    ...(user && scope === 'assigned' && { assignedTo: user.id }),
  };
  // The map view loads its own clusters
  const { data, isPending, isError, error, isFetching, refetch } = useIncidents(
    { ...filters, page, ...(sort !== 'newest' && { sort }) },
    !isMapView,
  );

  const update = (changes: Record<string, string | null>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    });

  const onFilterChange = (key: FilterKey, value: string) => update({ [key]: value, page: null });

  return (
    <div className="max-w-4xl w-full mx-auto px-4 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-bold text-2xl text-slate-900">Issues</h1>
          <p className="text-sm text-slate-600">
            Problems residents have reported. Back the ones that affect you too.
          </p>
        </div>
        <Link to="/incidents/new" className={buttonClass('primary', 'sm', 'shrink-0')}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Report an issue
        </Link>
      </div>

      <IncidentFiltersBar
        values={{
          scope: scope ?? '',
          status: status ?? '',
          verification: verification ?? '',
          category: category ?? '',
          severity: severity ?? '',
        }}
        onChange={onFilterChange}
        scopeOptions={scopeOptions}
      />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div role="group" aria-label="View" className="flex gap-2">
          {(['list', 'map'] as const).map((view) => (
            <Button
              key={view}
              size="sm"
              variant={(view === 'map') === isMapView ? 'primary' : 'secondary'}
              aria-pressed={(view === 'map') === isMapView}
              onClick={() => update({ view: view === 'map' ? 'map' : null, page: null })}
            >
              {view === 'map' ? 'Map' : 'List'}
            </Button>
          ))}
        </div>
        {!isMapView && (
          <div className="w-44">
            <Select
              label="Sort"
              value={sort}
              onChange={(e) =>
                update({ sort: e.target.value === 'newest' ? null : e.target.value, page: null })
              }
            >
              {INCIDENT_SORTS.map((s) => (
                <option key={s} value={s}>
                  {SORT_LABELS[s]}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      {isMapView ? (
        <IncidentsMapView filters={filters} />
      ) : isPending ? (
        <Spinner label="Loading issues…" />
      ) : isError ? (
        <div className="space-y-3">
          <Alert>{getApiErrorMessage(error)}</Alert>
          <Button variant="secondary" size="sm" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : data.items.length === 0 ? (
        <p className="text-sm text-slate-600 py-10 text-center">No issues match these filters.</p>
      ) : (
        <>
          <ul className={isFetching ? 'space-y-3 opacity-60 transition-opacity' : 'space-y-3'}>
            {data.items.map((incident) => (
              <IncidentListItem key={incident.id} incident={incident} />
            ))}
          </ul>
          <Pagination
            pagination={data.pagination}
            onPageChange={(next) => update({ page: String(next) })}
          />
        </>
      )}
    </div>
  );
};
