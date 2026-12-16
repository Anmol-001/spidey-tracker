import React from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { isAxiosError } from 'axios';
import { ArrowLeft, SearchX } from 'lucide-react';
import { Alert } from '../components/ui/Alert';
import { Spinner } from '../components/ui/Spinner';
import { EmptyState } from '../components/ui/EmptyState';
import { buttonClass } from '../components/ui/Button';
import { getApiErrorMessage } from '../utils/apiError';
import { cn } from '../utils/cn';
import { formatRelative, formatTimestamp } from '../utils/formatters';
import { useAuth } from '../features/auth/hooks/useAuth';
import { useIncident } from '../features/incidents/hooks/useIncidents';
import { IncidentMap } from '../features/incidents/components/IncidentMap';
import { IncidentActions } from '../features/incidents/components/IncidentActions';
import { BeforeAfter, IncidentPhotos } from '../features/incidents/components/IncidentPhotos';
import { SupportButton } from '../features/incidents/components/SupportButton';
import type { ReportNavigationState } from '../features/incidents/components/ReportIncidentForm';
import { IncidentTimeline, personName } from '../features/incidents/components/IncidentTimeline';
import { IncidentKerb } from '../features/incidents/components/StatusKerb';
import {
  SeverityMeter,
  StatusPlate,
  VerificationNote,
} from '../features/incidents/components/IncidentBadges';
import { CATEGORY_LABELS } from '../features/incidents/incident.types';
import { CATEGORY_DETAILS } from '../features/incidents/categories';
import { canEditReport, canVerify } from '../features/incidents/incident.permissions';

const OBJECT_ID = /^[0-9a-f]{24}$/i;

const NotFound: React.FC = () => (
  <EmptyState
    icon={SearchX}
    title="Issue not found."
    action={
      <Link to="/incidents" className={buttonClass('secondary')}>
        See all issues
      </Link>
    }
  >
    It may have been deleted, or the link is incomplete.
  </EmptyState>
);

export const IncidentDetailPage: React.FC = () => {
  const { id = '' } = useParams();

  return (
    <div className="mx-auto w-full max-w-page px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <Link
        to="/incidents"
        className="inline-flex items-center gap-1.5 rounded text-sm font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All issues
      </Link>
      <div className="mt-6">{OBJECT_ID.test(id) ? <IncidentDetail id={id} /> : <NotFound />}</div>
    </div>
  );
};

/** A heading for one part of the page, in the condensed display width */
const SectionTitle: React.FC<{ id: string; children: React.ReactNode }> = ({ id, children }) => (
  <h2 id={id} className="heading-display text-xl">
    {children}
  </h2>
);

const IncidentDetail: React.FC<{ id: string }> = ({ id }) => {
  const { user } = useAuth();
  const { data: incident, isPending, isError, error } = useIncident(id);
  const failedPhotos = (useLocation().state as ReportNavigationState | null)?.failedPhotos ?? 0;

  if (isPending) return <Spinner label="Loading issue…" />;
  if (isError) {
    const notFound = isAxiosError(error) && error.response?.status === 404;
    return notFound ? <NotFound /> : <Alert>{getApiErrorMessage(error)}</Alert>;
  }
  if (!user) return null;

  const CategoryIcon = CATEGORY_DETAILS[incident.category].icon;
  // Mirrors the check inside IncidentActions, so no empty cell takes up space
  const showActions = canVerify(user) || canEditReport(incident, user);
  // "you" opens a table cell, so it is capitalised there
  const person = (id: string) => {
    const name = personName(incident, id, user.id);
    return name === 'you' ? 'You' : name;
  };
  const details = [
    { label: 'Reported by', value: person(incident.createdBy) },
    { label: 'Reported on', value: formatTimestamp(incident.createdAt) },
    {
      label: 'Field officer',
      value: incident.assignedTo ? person(incident.assignedTo) : 'Not assigned yet',
    },
    { label: 'Last update', value: formatRelative(incident.updatedAt) },
  ];

  return (
    <article className="space-y-10">
      {/* What, where, and how far along */}
      <header className="space-y-6">
        <div className="space-y-3">
          <p className="inline-flex items-center gap-2 text-sm font-medium text-ink-muted">
            <CategoryIcon className="h-4 w-4" aria-hidden="true" />
            {CATEGORY_LABELS[incident.category]}
          </p>
          <h1 className="heading-display max-w-4xl text-3xl sm:text-4xl">{incident.title}</h1>
          {incident.address && <p className="text-lg text-ink-muted">{incident.address}</p>}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-sm text-ink-muted">
            <StatusPlate status={incident.status} />
            <SeverityMeter severity={incident.severity} long />
            <VerificationNote verification={incident.verification} />
          </div>
        </div>
        <SupportButton incident={incident} user={user} />
        <IncidentKerb incident={incident} className="max-w-3xl" />
      </header>

      <div className="grid gap-10 border-t border-line pt-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:grid-rows-[auto_1fr] lg:gap-x-14">
        {/* Staff controls come first on phones, beside the issue on wide screens */}
        {showActions && (
          <div className="lg:col-start-2 lg:row-start-1">
            <IncidentActions incident={incident} user={user} />
          </div>
        )}
        <div className="min-w-0 space-y-10 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {failedPhotos > 0 && (
            <Alert>
              {failedPhotos === 1 ? '1 photo' : `${failedPhotos} photos`} could not be uploaded. Add
              them again below.
            </Alert>
          )}

          <section aria-labelledby="description-heading" className="space-y-3">
            <SectionTitle id="description-heading">What happened</SectionTitle>
            <p className="max-w-reading whitespace-pre-line leading-relaxed text-ink">
              {incident.description}
            </p>
          </section>

          <BeforeAfter incident={incident} />
          <IncidentPhotos incident={incident} user={user} />

          <section aria-labelledby="location-heading" className="space-y-3">
            <SectionTitle id="location-heading">Location</SectionTitle>
            <IncidentMap point={incident} />
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
              <span className="tabular-nums text-ink-faint">
                {incident.latitude.toFixed(5)}, {incident.longitude.toFixed(5)}
              </span>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${incident.latitude},${incident.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="text-link"
              >
                Get directions
              </a>
            </div>
          </section>
        </div>

        <aside
          className={cn(
            'space-y-8 lg:col-start-2',
            showActions ? 'lg:row-start-2' : 'lg:row-span-2 lg:row-start-1',
          )}
        >
          <section aria-labelledby="details-heading" className="space-y-3">
            <SectionTitle id="details-heading">Details</SectionTitle>
            <dl className="border-t border-line text-sm">
              {details.map((d) => (
                <div
                  key={d.label}
                  className="flex justify-between gap-4 border-b border-line py-2.5"
                >
                  <dt className="text-ink-muted">{d.label}</dt>
                  <dd className="text-right font-medium text-ink">{d.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="history-heading" className="space-y-4">
            <SectionTitle id="history-heading">History</SectionTitle>
            <IncidentTimeline incident={incident} currentUserId={user.id} />
          </section>
        </aside>
      </div>
    </article>
  );
};
