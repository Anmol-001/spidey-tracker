import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, ThumbsUp } from 'lucide-react';
import { formatTimestamp } from '../../../utils/formatters';
import { cn } from '../../../utils/cn';
import { CATEGORY_LABELS, type Incident } from '../incident.types';
import { CATEGORY_DETAILS } from '../categories';
import { SeverityBadge, StatusBadge, VerificationBadge } from './IncidentBadges';

export const IncidentListItem: React.FC<{ incident: Incident }> = ({ incident }) => {
  const CategoryIcon = CATEGORY_DETAILS[incident.category].icon;

  return (
    <li>
      <Link
        to={`/incidents/${incident.id}`}
        className="flex gap-4 surface-card surface-card-hover rounded-xl p-4 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
      >
        <span className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
          <CategoryIcon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading font-semibold text-slate-900">{incident.title}</h2>
            <div className="flex flex-wrap gap-2">
              <StatusBadge status={incident.status} />
              <VerificationBadge verification={incident.verification} />
              <SeverityBadge severity={incident.severity} />
            </div>
          </div>
          <p className="text-sm text-slate-600 line-clamp-2">{incident.description}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span>{CATEGORY_LABELS[incident.category]}</span>
            <span>{formatTimestamp(incident.createdAt)}</span>
            {incident.address && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" aria-hidden="true" />
                {incident.address}
              </span>
            )}
            {incident.supportCount > 0 && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 font-medium',
                  incident.supportedByMe ? 'text-brand-700' : 'text-slate-600',
                )}
              >
                <ThumbsUp className="h-3 w-3" aria-hidden="true" />
                {incident.supportCount} {incident.supportCount === 1 ? 'resident' : 'residents'}{' '}
                backed this
                {incident.supportedByMe && <span className="sr-only">, including you</span>}
              </span>
            )}
          </div>
        </div>
      </Link>
    </li>
  );
};
