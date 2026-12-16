import React, { useEffect } from 'react';
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

// CircleMarker avoids Leaflet's default marker images, which bundlers fail to resolve
const MARKER_STYLE = { color: '#ffffff', weight: 3, fillColor: '#147a70', fillOpacity: 1 };
/** All of India: the view until a point is picked */
const INDIA_VIEW = { center: [22.5, 79] as [number, number], zoom: 4 };
const POINT_ZOOM = 14;

export interface MapPoint {
  latitude: number;
  longitude: number;
}

const isValidPoint = (p: Partial<MapPoint> | null | undefined): p is MapPoint =>
  !!p && Number.isFinite(p.latitude) && Number.isFinite(p.longitude);

/** Keeps the view centered on the point when it changes (e.g. typed coordinates) */
const FollowPoint: React.FC<{ point: MapPoint }> = ({ point }) => {
  const map = useMap();
  useEffect(() => {
    map.setView([point.latitude, point.longitude], Math.max(map.getZoom(), POINT_ZOOM));
  }, [map, point.latitude, point.longitude]);
  return null;
};

const ClickToPick: React.FC<{ onPick: (point: MapPoint) => void }> = ({ onPick }) => {
  useMapEvents({
    click: (e) =>
      onPick({
        // 6 decimals ≈ 10 cm; more is noise
        latitude: Number(e.latlng.lat.toFixed(6)),
        longitude: Number(e.latlng.wrap().lng.toFixed(6)),
      }),
  });
  return null;
};

export interface IncidentMapProps {
  point?: Partial<MapPoint> | null | undefined;
  /** When provided, clicking the map picks a location */
  onPick?: ((point: MapPoint) => void) | undefined;
  className?: string;
}

export const IncidentMap: React.FC<IncidentMapProps> = ({ point, onPick, className }) => {
  const valid = isValidPoint(point) ? point : null;

  return (
    <MapContainer
      center={valid ? [valid.latitude, valid.longitude] : INDIA_VIEW.center}
      zoom={valid ? POINT_ZOOM : INDIA_VIEW.zoom}
      scrollWheelZoom={!!onPick}
      className={className ?? 'z-0 h-72 w-full rounded-xl border border-line'}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {valid && (
        <>
          <CircleMarker
            center={[valid.latitude, valid.longitude]}
            radius={10}
            pathOptions={MARKER_STYLE}
          />
          <FollowPoint point={valid} />
        </>
      )}
      {onPick && <ClickToPick onPick={onPick} />}
    </MapContainer>
  );
};
