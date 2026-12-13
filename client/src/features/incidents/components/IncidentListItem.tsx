import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { formatTimestamp } from '../../../utils/formatters';
import { CATEGORY_LABELS, type Incident } from '../incident.types';
import { SeverityBadge, StatusBadge, VerificationBadge } from './IncidentBadges';

export const IncidentListItem: React.FC<{ incident: Incident }> = ({ incident }) => (
  <li>
    <Link
      to={`/incidents/${incident.id}`}
      className="block glass-card glass-card-hover rounded-xl p-4 space-y-2 focus:outline-none focus:ring-2 focus:ring-spider-500/60"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading font-semibold text-white">{incident.title}</h2>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status={incident.status} />
          <VerificationBadge verification={incident.verification} />
          <SeverityBadge severity={incident.severity} />
        </div>
      </div>
      <p className="text-sm text-slate-400 line-clamp-2">{incident.description}</p>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        <span>{CATEGORY_LABELS[incident.category]}</span>
        <span>{formatTimestamp(incident.createdAt)}</span>
        {incident.address && (
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3 w-3" aria-hidden="true" />
            {incident.address}
          </span>
        )}
      </div>
    </Link>
  </li>
);
