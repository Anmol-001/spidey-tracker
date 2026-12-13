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
import { STATUS_LABELS, type IncidentCluster, type IncidentStatus } from '../incident.types';
import { toBbox } from '../geo';

const STATUS_COLORS: Record<IncidentStatus, string> = {
  open: '#d97706',
  in_progress: '#0284c7',
  resolved: '#059669',
};
/** brand-600 in tailwind.config.ts */
const SCAN_COLOR = '#147a70';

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
    const size = count < 10 ? 32 : count < 100 ? 40 : 48;
    icon = divIcon({
      className: '', // no default white box
      iconSize: [size, size],
      html: `<span class="flex h-full w-full items-center justify-center rounded-full border-2 border-white bg-brand-600 text-xs font-bold text-white shadow-md">${count}<span class="sr-only"> issues, zoom in</span></span>`,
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
    className="h-[32rem] w-full rounded-xl border border-slate-200 z-0"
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
          radius={9}
          pathOptions={{
            color: STATUS_COLORS[cluster.incident.status],
            fillColor: STATUS_COLORS[cluster.incident.status],
            fillOpacity: 0.6,
          }}
        >
          <Popup>
            <div className="space-y-1">
              <Link to={`/incidents/${cluster.incident.id}`} className="font-semibold">
                {cluster.incident.title}
              </Link>
              <div>{STATUS_LABELS[cluster.incident.status]}</div>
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
