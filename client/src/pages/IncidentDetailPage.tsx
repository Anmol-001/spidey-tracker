import React from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { isAxiosError } from 'axios';
import { ArrowLeft } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Alert } from '../components/ui/Alert';
import { Spinner } from '../components/ui/Spinner';
import { getApiErrorMessage } from '../utils/apiError';
import { formatTimestamp } from '../utils/formatters';
import { useAuth } from '../features/auth/hooks/useAuth';
import { useIncident } from '../features/incidents/hooks/useIncidents';
import { IncidentMap } from '../features/incidents/components/IncidentMap';
import { IncidentActions } from '../features/incidents/components/IncidentActions';
import { BeforeAfter, IncidentPhotos } from '../features/incidents/components/IncidentPhotos';
import { SupportButton } from '../features/incidents/components/SupportButton';
import type { ReportNavigationState } from '../features/incidents/components/ReportIncidentForm';
import { IncidentTimeline, personName } from '../features/incidents/components/IncidentTimeline';
import {
  SeverityBadge,
  StatusBadge,
  VerificationBadge,
} from '../features/incidents/components/IncidentBadges';
import { CATEGORY_LABELS } from '../features/incidents/incident.types';

const OBJECT_ID = /^[0-9a-f]{24}$/i;

export const IncidentDetailPage: React.FC = () => {
  const { id = '' } = useParams();

  return (
    <div className="max-w-4xl w-full mx-auto px-4 py-10 space-y-6">
      <Link
        to="/incidents"
        className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All issues
      </Link>
      {OBJECT_ID.test(id) ? <IncidentDetail id={id} /> : <Alert>Issue not found.</Alert>}
    </div>
  );
};

const IncidentDetail: React.FC<{ id: string }> = ({ id }) => {
  const { user } = useAuth();
  const { data: incident, isPending, isError, error } = useIncident(id);
  const failedPhotos = (useLocation().state as ReportNavigationState | null)?.failedPhotos ?? 0;

  if (isPending) return <Spinner label="Loading issue…" />;
  if (isError) {
    const notFound = isAxiosError(error) && error.response?.status === 404;
    return <Alert>{notFound ? 'Issue not found.' : getApiErrorMessage(error)}</Alert>;
  }
  if (!user) return null;

  const facts = [
    { label: 'Category', value: CATEGORY_LABELS[incident.category] },
    { label: 'Reported', value: formatTimestamp(incident.createdAt) },
    { label: 'Address', value: incident.address || '—' },
    {
      label: 'Coordinates',
      value: `${incident.latitude.toFixed(5)}, ${incident.longitude.toFixed(5)}`,
    },
    { label: 'Reported by', value: personName(incident, incident.createdBy, user.id) },
    {
      label: 'Assigned to',
      value: incident.assignedTo
        ? personName(incident, incident.assignedTo, user.id)
        : 'Not yet assigned',
    },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card hoverEffect={false} className="lg:col-span-2 space-y-5">
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={incident.status} />
            <VerificationBadge verification={incident.verification} />
            <SeverityBadge severity={incident.severity} />
          </div>
          <h1 className="font-heading font-bold text-2xl text-slate-900">{incident.title}</h1>
          <p className="text-sm text-slate-700 whitespace-pre-line">{incident.description}</p>
        </div>
        <SupportButton incident={incident} user={user} />
        <BeforeAfter incident={incident} />
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          {facts.map((f) => (
            <div key={f.label}>
              <dt className="text-xs text-slate-500">{f.label}</dt>
              <dd className="text-slate-800">{f.value}</dd>
            </div>
          ))}
        </dl>
        <IncidentMap point={incident} />
      </Card>

      <div className="space-y-6">
        {failedPhotos > 0 && (
          <Alert>
            {failedPhotos === 1 ? '1 photo' : `${failedPhotos} photos`} could not be uploaded. Add
            them again below.
          </Alert>
        )}
        <IncidentActions incident={incident} user={user} />
        <IncidentPhotos incident={incident} user={user} />
        <section aria-labelledby="history-heading" className="space-y-3">
          <h2 id="history-heading" className="font-heading font-semibold text-slate-900">
            History
          </h2>
          <IncidentTimeline incident={incident} currentUserId={user.id} />
        </section>
      </div>
    </div>
  );
};
