import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Button, buttonClass } from '../components/ui/Button';
import { Alert } from '../components/ui/Alert';
import { Spinner } from '../components/ui/Spinner';
import { Pagination } from '../components/ui/Pagination';
import { getApiErrorMessage } from '../utils/apiError';
import { useAuth } from '../features/auth/hooks/useAuth';
import { useIncidents } from '../features/incidents/hooks/useIncidents';
import { IncidentListItem } from '../features/incidents/components/IncidentListItem';
import { IncidentsOverviewMap } from '../features/incidents/components/IncidentsOverviewMap';
import {
  IncidentFiltersBar,
  type FilterKey,
} from '../features/incidents/components/IncidentFiltersBar';
import {
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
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
  const category = pick(params.get('category'), INCIDENT_CATEGORIES);
  const severity = pick(params.get('severity'), INCIDENT_SEVERITIES);
  const page = Math.max(1, Number.parseInt(params.get('page') ?? '', 10) || 1);
  const scopeOptions = [
    { value: 'reported', label: 'Reported by me' },
    ...(user?.role === 'responder' ? [{ value: 'assigned', label: 'Assigned to me' }] : []),
  ];
  const scope = scopeOptions.find((o) => o.value === params.get('scope'))?.value;
  const isMapView = params.get('view') === 'map';
  // Visible map area; the map loads the incidents inside it
  const [bbox, setBbox] = useState<string>();

  const filters: IncidentFilters = {
    // The map shows up to 100 markers (API maximum) instead of a 20-item page
    ...(isMapView ? { limit: 100, ...(bbox && { bbox }) } : { page }),
    ...(status && { status }),
    ...(category && { category }),
    ...(severity && { severity }),
    ...(user && scope === 'reported' && { createdBy: user.id }),
    ...(user && scope === 'assigned' && { assignedTo: user.id }),
  };
  const { data, isPending, isError, error, isFetching, refetch } = useIncidents(filters);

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
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-heading font-bold text-2xl text-white">Incidents</h1>
        <Link to="/incidents/new" className={buttonClass('primary', 'sm')}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Report incident
        </Link>
      </div>

      <IncidentFiltersBar
        values={{
          scope: scope ?? '',
          status: status ?? '',
          category: category ?? '',
          severity: severity ?? '',
        }}
        onChange={onFilterChange}
        scopeOptions={scopeOptions}
      />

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

      {isPending ? (
        <Spinner label="Loading incidents…" />
      ) : isError ? (
        <div className="space-y-3">
          <Alert>{getApiErrorMessage(error)}</Alert>
          <Button variant="secondary" size="sm" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : isMapView ? (
        // The map stays up when an area is empty, so the user can pan elsewhere
        <div className="space-y-2">
          <IncidentsOverviewMap incidents={data.items} onBoundsChange={setBbox} />
          <p className="text-xs text-slate-500">
            Showing {data.items.length} of {data.pagination.total} matching incidents
            {bbox ? ' in this area' : ''}.
            {data.items.length < data.pagination.total && ' Zoom in to see the rest.'}
          </p>
        </div>
      ) : data.items.length === 0 ? (
        <p className="text-sm text-slate-400 py-10 text-center">
          No incidents match these filters.
        </p>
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
