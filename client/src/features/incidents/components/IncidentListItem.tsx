import React from 'react';
import { Link } from 'react-router-dom';
import { ThumbsUp } from 'lucide-react';
import { formatRelative, formatTimestamp } from '../../../utils/formatters';
import { cn } from '../../../utils/cn';
import { CATEGORY_LABELS, type Incident } from '../incident.types';
import { CATEGORY_DETAILS } from '../categories';
import { SeverityMeter, StatusMark, VerificationNote } from './IncidentBadges';

/** One issue in the list: what, where, how far along, and how many residents it affects */
export const IncidentListItem: React.FC<{ incident: Incident }> = ({ incident }) => {
  const CategoryIcon = CATEGORY_DETAILS[incident.category].icon;
  const backers = incident.supportCount;

  return (
    <li className="border-b border-line">
      <Link
        to={`/incidents/${incident.id}`}
        className="group -mx-3 grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 rounded-md px-3 py-4 transition-colors hover:bg-mist sm:gap-x-4"
      >
        <span className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-md bg-mist text-ink-muted transition-colors group-hover:bg-white">
          <CategoryIcon className="h-5 w-5" aria-hidden="true" />
        </span>

        <div className="min-w-0">
          <h2 className="text-[1.0625rem] font-semibold leading-snug text-ink group-hover:text-brand-800">
            {incident.title}
          </h2>
          {incident.address && (
            <p className="mt-0.5 truncate text-sm text-ink-muted">{incident.address}</p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.8125rem] text-ink-faint">
            <StatusMark status={incident.status} />
            <span>{CATEGORY_LABELS[incident.category]}</span>
            <time dateTime={incident.createdAt} title={formatTimestamp(incident.createdAt)}>
              {formatRelative(incident.createdAt)}
            </time>
            <SeverityMeter severity={incident.severity} />
            <VerificationNote verification={incident.verification} quiet />
          </div>
        </div>

        <div className="flex flex-col items-end pt-0.5">
          {backers > 0 && (
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-sm font-semibold',
                incident.supportedByMe ? 'bg-brand-100 text-brand-800' : 'text-ink-muted',
              )}
              title={`${backers} ${backers === 1 ? 'resident' : 'residents'} backed this`}
            >
              <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {backers}
                <span className="sr-only">
                  {' '}
                  {backers === 1 ? 'resident' : 'residents'} backed this
                  {incident.supportedByMe && ', including you'}
                </span>
              </span>
            </span>
          )}
        </div>
      </Link>
    </li>
  );
};

/** Placeholder rows while the first page loads */
export const IncidentListSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <ul aria-hidden="true" className="border-t border-line">
    {Array.from({ length: rows }, (_, i) => (
      <li key={i} className="flex gap-4 border-b border-line py-4">
        <span className="h-10 w-10 shrink-0 animate-pulse rounded-md bg-mist" />
        <div className="flex-1 space-y-2.5 pt-1">
          <span className="block h-4 w-3/5 animate-pulse rounded bg-mist" />
          <span className="block h-3 w-2/5 animate-pulse rounded bg-mist" />
          <span className="block h-3 w-4/5 animate-pulse rounded bg-mist" />
        </div>
      </li>
    ))}
  </ul>
);
