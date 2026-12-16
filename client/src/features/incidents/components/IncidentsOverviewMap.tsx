import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import { divIcon, latLng, latLngBounds, type DivIcon, type LatLngBounds } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { PathOptions } from 'leaflet';
import type { IncidentCluster, IncidentStatus } from '../incident.types';
import { toBbox } from '../geo';
import { StatusPlate } from './IncidentBadges';

/** Ink and teal from tailwind.config.ts (Leaflet paths take colours, not classes) */
const INK = '#17302c';
const TEAL = '#147a70';
const KERB = '#f5b700';

/**
 * One marker per issue, in the status colours: solid yellow while it waits for the ward,
 * a hollow teal ring while work is under way, solid teal once it is fixed.
 */
const MARKER_STYLES: Record<IncidentStatus, PathOptions> = {
  open: { color: INK, weight: 1.5, fillColor: KERB, fillOpacity: 1 },
  in_progress: { color: TEAL, weight: 3, fillColor: '#ffffff', fillOpacity: 1 },
  resolved: { color: '#ffffff', weight: 2, fillColor: TEAL, fillOpacity: 1 },
};
const SCAN_COLOR = TEAL;

/** All of India: the view before the first issues load */
const INDIA_VIEW = { center: [22.5, 79] as [number, number], zoom: 5 };

/** The box around a cluster's incidents (a single point when they share one spot) */
function clusterBounds(cluster: IncidentCluster): LatLngBounds {
  const { south, west, north, east } = cluster.bounds;
  return latLngBounds([south, west], [north, east]);
}

/** The visible area and zoom, which decide what the map loads */
export interface MapView {
  bbox: string;
  zoom: number;
}

/** A radar scan: the circle searched around the user */
export interface MapScan {
  latitude: number;
  longitude: number;
  radiusKm: number;
}

// One icon per count, so a re-render keeps the marker's element (and keyboard focus)
const clusterIcons = new Map<number, DivIcon>();
function clusterIcon(count: number): DivIcon {
  let icon = clusterIcons.get(count);
  if (!icon) {
    const size = count < 10 ? 30 : count < 100 ? 38 : 46;
    icon = divIcon({
      className: '', // no default white box
      iconSize: [size, size],
      html: `<span class="flex h-full w-full items-center justify-center rounded-full bg-ink text-sm font-semibold text-white shadow-[0_0_0_2px_#fff,0_1px_4px_rgba(23,48,44,0.35)]">${count}<span class="sr-only"> issues, zoom in</span></span>`,
    });
    clusterIcons.set(count, icon);
  }
  return icon;
}

/** Several incidents: a bubble with their count that zooms to them on click or Enter */
const ClusterMarker: React.FC<{ cluster: IncidentCluster }> = ({ cluster }) => {
  const map = useMap();
  const zoomIn = () => {
    const bounds = clusterBounds(cluster);
    // Incidents at one spot have no extent to fit: step closer instead
    if (bounds.getSouthWest().equals(bounds.getNorthEast())) {
      map.setView([cluster.latitude, cluster.longitude], map.getZoom() + 2);
    } else {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 18 });
    }
  };
  return (
    <Marker
      position={[cluster.latitude, cluster.longitude]}
      icon={clusterIcon(cluster.count)}
      eventHandlers={{
        click: zoomIn,
        keypress: (e) => {
          if (e.originalEvent.key === 'Enter') zoomIn();
        },
      }}
    />
  );
};

/**
 * Zooms to fit every incident in the first clusters loaded; after that the user (or a scan)
 * decides the view. Uses each cluster's bounds, not its centre: a whole city is one cluster at
 * country zoom, and fitting its centre alone would land on one street.
 */
const FitToClusters: React.FC<{ clusters: IncidentCluster[]; scanning: boolean }> = ({
  clusters,
  scanning,
}) => {
  const map = useMap();
  const fitted = useRef(false);
  useEffect(() => {
    if (scanning) fitted.current = true;
    if (fitted.current || clusters.length === 0) return;
    fitted.current = true;
    const bounds = clusters.reduce(
      (all, cluster) => all.extend(clusterBounds(cluster)),
      clusterBounds(clusters[0]!),
    );
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
  }, [map, clusters, scanning]);
  return null;
};

/** Zooms to the scanned circle whenever a scan starts or its radius changes */
const FitToScan: React.FC<{ scan: MapScan }> = ({ scan }) => {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(latLng(scan.latitude, scan.longitude).toBounds(scan.radiusKm * 2000));
  }, [map, scan]);
  return null;
};

const ReportView: React.FC<{ onChange: (view: MapView) => void }> = ({ onChange }) => {
  const map = useMapEvents({
    moveend: () => onChange({ bbox: toBbox(map.getBounds()), zoom: Math.round(map.getZoom()) }),
  });
  return null;
};

export interface IncidentsOverviewMapProps {
  clusters: IncidentCluster[];
  /** Called with the visible area and zoom after every pan or zoom */
  onViewChange: (view: MapView) => void;
  /** Draws the scanned circle and zooms to it */
  scan?: MapScan | undefined;
}

export const IncidentsOverviewMap: React.FC<IncidentsOverviewMapProps> = ({
  clusters,
  onViewChange,
  scan,
}) => (
  <MapContainer
    center={INDIA_VIEW.center}
    zoom={INDIA_VIEW.zoom}
    className="z-0 h-[26rem] w-full rounded-xl border border-line sm:h-[34rem]"
  >
    <TileLayer
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
    />
    {scan && (
      <>
        <Circle
          center={[scan.latitude, scan.longitude]}
          radius={scan.radiusKm * 1000}
          interactive={false}
          pathOptions={{
            color: SCAN_COLOR,
            weight: 2,
            dashArray: '6 6',
            fillColor: SCAN_COLOR,
            fillOpacity: 0.06,
          }}
        />
        <CircleMarker
          center={[scan.latitude, scan.longitude]}
          radius={6}
          interactive={false}
          pathOptions={{ color: '#ffffff', weight: 2, fillColor: SCAN_COLOR, fillOpacity: 1 }}
        />
      </>
    )}
    {clusters.map((cluster) =>
      cluster.incident ? (
        <CircleMarker
          key={cluster.incident.id}
          center={[cluster.latitude, cluster.longitude]}
          radius={8}
          pathOptions={MARKER_STYLES[cluster.incident.status]}
        >
          <Popup>
            <div className="max-w-[15rem] space-y-2">
              <Link
                to={`/incidents/${cluster.incident.id}`}
                className="block text-[0.9375rem] font-semibold leading-snug !text-ink hover:underline"
              >
                {cluster.incident.title}
              </Link>
              <StatusPlate status={cluster.incident.status} />
            </div>
          </Popup>
        </CircleMarker>
      ) : (
        <ClusterMarker key={`${cluster.latitude},${cluster.longitude}`} cluster={cluster} />
      ),
    )}
    {/* Listener first: effects run in order, and the initial fit already moves the map */}
    <ReportView onChange={onViewChange} />
    <FitToClusters clusters={clusters} scanning={!!scan} />
    {scan && <FitToScan scan={scan} />}
  </MapContainer>
);

/** What the map's marks mean */
export const MapLegend: React.FC = () => (
  <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
    <li className="inline-flex items-center gap-1.5">
      <span className="h-3 w-3 rounded-full border-[1.5px] border-ink bg-kerb" aria-hidden="true" />
      Open
    </li>
    <li className="inline-flex items-center gap-1.5">
      <span
        className="h-3 w-3 rounded-full border-[3px] border-brand-600 bg-white"
        aria-hidden="true"
      />
      In progress
    </li>
    <li className="inline-flex items-center gap-1.5">
      <span className="h-3 w-3 rounded-full bg-brand-600" aria-hidden="true" />
      Resolved
    </li>
    <li className="inline-flex items-center gap-1.5">
      <span
        className="flex h-4 w-4 items-center justify-center rounded-full bg-ink text-[9px] font-semibold text-white"
        aria-hidden="true"
      >
        3
      </span>
      Several issues, select to zoom in
    </li>
  </ul>
);
