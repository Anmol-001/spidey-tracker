import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { CircleMarker, MapContainer, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { latLngBounds } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { STATUS_LABELS, type Incident, type IncidentStatus } from '../incident.types';
import { toBbox } from '../geo';

const STATUS_COLORS: Record<IncidentStatus, string> = {
  open: '#f59e0b',
  in_progress: '#38bdf8',
  resolved: '#10b981',
};

/** Zooms to fit the first set of markers; after that the user's panning decides the view */
const FitToIncidents: React.FC<{ incidents: Incident[] }> = ({ incidents }) => {
  const map = useMap();
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current || incidents.length === 0) return;
    fitted.current = true;
    const bounds = latLngBounds(incidents.map((i) => [i.latitude, i.longitude]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
  }, [map, incidents]);
  return null;
};

const ReportBounds: React.FC<{ onChange: (bbox: string) => void }> = ({ onChange }) => {
  const map = useMapEvents({ moveend: () => onChange(toBbox(map.getBounds())) });
  return null;
};

export interface IncidentsOverviewMapProps {
  incidents: Incident[];
  /** Called with the visible area after every pan or zoom */
  onBoundsChange: (bbox: string) => void;
}

export const IncidentsOverviewMap: React.FC<IncidentsOverviewMapProps> = ({
  incidents,
  onBoundsChange,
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
    {incidents.map((incident) => (
      <CircleMarker
        key={incident.id}
        center={[incident.latitude, incident.longitude]}
        radius={9}
        pathOptions={{
          color: STATUS_COLORS[incident.status],
          fillColor: STATUS_COLORS[incident.status],
          fillOpacity: 0.6,
        }}
      >
        <Popup>
          <div className="space-y-1">
            <Link to={`/incidents/${incident.id}`} className="font-semibold">
              {incident.title}
            </Link>
            <div>{STATUS_LABELS[incident.status]}</div>
          </div>
        </Popup>
      </CircleMarker>
    ))}
    {/* Listener first: effects run in order, and the initial fit already moves the map */}
    <ReportBounds onChange={onBoundsChange} />
    <FitToIncidents incidents={incidents} />
  </MapContainer>
);
