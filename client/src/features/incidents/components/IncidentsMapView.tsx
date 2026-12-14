import React, { useState } from 'react';
import { LocateFixed, X } from 'lucide-react';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { Select } from '../../../components/ui/Select';
import { getApiErrorMessage } from '../../../utils/apiError';
import { useIncidentClusters } from '../hooks/useIncidents';
import { useLocateUser } from '../hooks/useLocateUser';
import type { IncidentClusterParams, IncidentFilters } from '../incident.types';
import { IncidentsOverviewMap, type MapScan } from './IncidentsOverviewMap';

const SCAN_RADII_KM = [1, 5, 25];

export interface IncidentsMapViewProps {
  /** The page's filters (status, category, severity, scope) */
  filters: Omit<IncidentFilters, 'page' | 'limit' | 'bbox'>;
}

/** Incident clusters in the visible area, and a radar scan around the user */
export const IncidentsMapView: React.FC<IncidentsMapViewProps> = ({ filters }) => {
  // The whole world until the map reports its first view
  const [view, setView] = useState<{ zoom: number; bbox?: string }>({ zoom: 5 });
  const [radiusKm, setRadiusKm] = useState(5);
  const [scan, setScan] = useState<MapScan>();
  const { locate, locating, error: locateError } = useLocateUser();

  const params: IncidentClusterParams = {
    ...filters,
    zoom: view.zoom,
    ...(view.bbox && { bbox: view.bbox }),
    ...(scan && { lat: scan.latitude, lng: scan.longitude, radiusKm: scan.radiusKm }),
  };
  const { data, isError, error, refetch } = useIncidentClusters(params);
  const shown = data?.clusters.reduce((sum, c) => sum + c.count, 0) ?? 0;

  const startScan = async () => {
    const position = await locate();
    if (position) setScan({ ...position, radiusKm });
  };

  const changeRadius = (km: number) => {
    setRadiusKm(km);
    if (scan) setScan({ ...scan, radiusKm: km });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        {scan ? (
          <Button variant="secondary" size="sm" onClick={() => setScan(undefined)}>
            <X className="h-4 w-4" aria-hidden="true" />
            Show all areas
          </Button>
        ) : (
          <Button variant="outline" size="sm" isLoading={locating} onClick={() => void startScan()}>
            {!locating && <LocateFixed className="h-4 w-4" aria-hidden="true" />}
            {locating ? 'Locating…' : 'Issues near me'}
          </Button>
        )}
        <div className="w-32">
          <Select
            label="Distance"
            value={radiusKm}
            onChange={(e) => changeRadius(Number(e.target.value))}
          >
            {SCAN_RADII_KM.map((km) => (
              <option key={km} value={km}>
                {km} km
              </option>
            ))}
          </Select>
        </div>
      </div>

      {locateError && <Alert>{locateError}</Alert>}
      {isError && (
        <div className="flex items-center gap-3">
          <Alert className="flex-1">{getApiErrorMessage(error)}</Alert>
          <Button variant="secondary" size="sm" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      )}

      {/* The map stays up when an area is empty, so the user can pan elsewhere */}
      <IncidentsOverviewMap clusters={data?.clusters ?? []} onViewChange={setView} scan={scan} />
      <p className="text-xs text-slate-500">
        {data
          ? `${data.total} matching ${data.total === 1 ? 'issue' : 'issues'}` +
            (view.bbox ? ' in this area' : '') +
            (scan ? ` within ${scan.radiusKm} km of you` : '') +
            '.' +
            (shown < data.total ? ' Zoom in to see the rest.' : '')
          : 'Loading issues…'}
      </p>
    </div>
  );
};
