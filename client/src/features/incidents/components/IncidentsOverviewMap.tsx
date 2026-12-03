import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet';
import { latLngBounds } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { STATUS_LABELS, type Incident, type IncidentStatus } from '../incident.types';

const STATUS_COLORS: Record<IncidentStatus, string> = {
  open: '#f59e0b',
  in_progress: '#38bdf8',
  resolved: '#10b981',
};

/** Zooms to fit all markers whenever the set of incidents changes */
const FitToIncidents: React.FC<{ incidents: Incident[] }> = ({ incidents }) => {
  const map = useMap();
  useEffect(() => {
    if (incidents.length === 0) return;
    const bounds = latLngBounds(incidents.map((i) => [i.latitude, i.longitude]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
  }, [map, incidents]);
  return null;
};

export const IncidentsOverviewMap: React.FC<{ incidents: Incident[] }> = ({ incidents }) => (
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
    <FitToIncidents incidents={incidents} />
  </MapContainer>
);
