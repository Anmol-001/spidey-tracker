import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Alert } from '../components/ui/Alert';
import { Spinner } from '../components/ui/Spinner';
import { PageHeader } from '../components/ui/PageHeader';
import { getApiErrorMessage } from '../utils/apiError';
import { useAuth } from '../features/auth/hooks/useAuth';
import { useIncident } from '../features/incidents/hooks/useIncidents';
import { canEditReport } from '../features/incidents/incident.permissions';
import { ReportIncidentForm } from '../features/incidents/components/ReportIncidentForm';

export const EditIncidentPage: React.FC = () => {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const { data: incident, isPending, isError, error } = useIncident(id);

  return (
    <div className="mx-auto w-full max-w-reading space-y-8 px-4 py-10 sm:px-6 sm:py-12">
      <PageHeader
        title="Edit issue"
        before={
          <Link
            to={`/incidents/${id}`}
            className="inline-flex items-center gap-1.5 rounded text-sm font-medium text-ink-muted hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to the issue
          </Link>
        }
      />
      {isPending ? (
        <Spinner label="Loading issue…" />
      ) : isError ? (
        <Alert>{getApiErrorMessage(error)}</Alert>
      ) : user && canEditReport(incident, user) ? (
        <ReportIncidentForm incident={incident} />
      ) : (
        <Alert>Reports can only be edited by an admin, or by the reporter while open.</Alert>
      )}
    </div>
  );
};
