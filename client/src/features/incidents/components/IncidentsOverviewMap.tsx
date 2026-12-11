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
import { divIcon, latLng, latLngBounds, type DivIcon } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { STATUS_LABELS, type IncidentCluster, type IncidentStatus } from '../incident.types';
import { toBbox } from '../geo';

const STATUS_COLORS: Record<IncidentStatus, string> = {
  open: '#f59e0b',
  in_progress: '#38bdf8',
  resolved: '#10b981',
};
/** cyber.radar in tailwind.config.ts */
const SCAN_COLOR = '#00ff88';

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
      html: `<span class="flex h-full w-full items-center justify-center rounded-full border-2 border-spider-500 bg-dark-900/90 text-xs font-bold text-white shadow-lg">${count}<span class="sr-only"> incidents, zoom in</span></span>`,
    });
    clusterIcons.set(count, icon);
  }
  return icon;
}

/** Several incidents: a bubble with their count that zooms in on click or Enter */
const ClusterMarker: React.FC<{ cluster: IncidentCluster }> = ({ cluster }) => {
  const map = useMap();
  const zoomIn = () => map.setView([cluster.latitude, cluster.longitude], map.getZoom() + 2);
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

/** Zooms to fit the first clusters loaded; after that the user (or a scan) decides the view */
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
    const bounds = latLngBounds(clusters.map((c) => [c.latitude, c.longitude]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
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
    center={[20, 0]}
    zoom={2}
    className="h-[32rem] w-full rounded-xl border border-dark-700 z-0"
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
