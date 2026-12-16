import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { List, ListFilter, Map as MapIcon, SearchX } from 'lucide-react';
import { Button, buttonClass } from '../components/ui/Button';
import { Alert } from '../components/ui/Alert';
import { InlineSelect } from '../components/ui/Select';
import { Pagination } from '../components/ui/Pagination';
import { PageHeader } from '../components/ui/PageHeader';
import { EmptyState } from '../components/ui/EmptyState';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { getApiErrorMessage } from '../utils/apiError';
import { cn } from '../utils/cn';
import { useAuth } from '../features/auth/hooks/useAuth';
import { useIncidents } from '../features/incidents/hooks/useIncidents';
import {
  IncidentListItem,
  IncidentListSkeleton,
} from '../features/incidents/components/IncidentListItem';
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
  // Phones keep the filters folded away until asked for
  const [filtersOpen, setFiltersOpen] = useState(false);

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
  const activeFilters = [status, verification, category, severity, scope].filter(Boolean).length;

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
  const clearFilters = () =>
    update({
      status: null,
      verification: null,
      category: null,
      severity: null,
      scope: null,
      page: null,
    });

  return (
    <div className="mx-auto w-full max-w-page space-y-6 px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <PageHeader
        title="Issues"
        description="Problems residents have reported. Back the ones that affect you too, so the ward sees what matters most."
      />

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SegmentedControl
              label="View"
              value={isMapView ? 'map' : 'list'}
              onChange={(view) => update({ view: view === 'map' ? 'map' : null, page: null })}
              options={[
                { value: 'list', label: 'List', icon: List },
                { value: 'map', label: 'Map', icon: MapIcon },
              ]}
            />
            <Button
              variant="secondary"
              size="sm"
              className="h-9 sm:hidden"
              aria-expanded={filtersOpen}
              aria-controls="issue-filters"
              onClick={() => setFiltersOpen((open) => !open)}
            >
              <ListFilter className="h-4 w-4" aria-hidden="true" />
              Filters
              {activeFilters > 0 && (
                <span className="rounded bg-brand-600 px-1.5 text-xs leading-5 text-white">
                  {activeFilters}
                </span>
              )}
            </Button>
          </div>
          {!isMapView && (
            <InlineSelect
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
            </InlineSelect>
          )}
        </div>

        <div id="issue-filters" className={cn(filtersOpen ? 'block' : 'hidden', 'sm:block')}>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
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
            {activeFilters > 0 && (
              <Button variant="ghost" size="sm" className="h-9 self-start" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </div>
        </div>
      </div>

      {isMapView ? (
        <IncidentsMapView filters={filters} />
      ) : isPending ? (
        <div role="status">
          <span className="sr-only">Loading issues…</span>
          <IncidentListSkeleton />
        </div>
      ) : isError ? (
        <div className="space-y-3">
          <Alert>{getApiErrorMessage(error)}</Alert>
          <Button variant="secondary" size="sm" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : data.items.length === 0 ? (
        activeFilters > 0 ? (
          <EmptyState
            icon={SearchX}
            title={
              scope === 'reported' && activeFilters === 1 ? 'Nothing reported yet' : 'No matches'
            }
            action={
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          >
            {scope === 'reported' && activeFilters === 1
              ? 'Issues you report show up here, so you can follow them until they are fixed.'
              : 'No issues match these filters. Clear them to see every issue.'}
          </EmptyState>
        ) : (
          <EmptyState
            title="No issues reported yet"
            action={
              <Link to="/incidents/new" className={buttonClass('primary')}>
                Report the first one
              </Link>
            }
          >
            Seen a pothole, a dark streetlight or a missed garbage pickup? Report it and it shows up
            here for your whole ward.
          </EmptyState>
        )
      ) : (
        <div className="space-y-6">
          <ul className={cn('border-t border-line transition-opacity', isFetching && 'opacity-60')}>
            {data.items.map((incident) => (
              <IncidentListItem key={incident.id} incident={incident} />
            ))}
          </ul>
          <Pagination
            pagination={data.pagination}
            onPageChange={(next) => update({ page: String(next) })}
            noun={['issue', 'issues']}
          />
        </div>
      )}
    </div>
  );
};
