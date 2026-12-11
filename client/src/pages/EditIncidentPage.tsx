import React from 'react';
import { useParams } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { Alert } from '../components/ui/Alert';
import { Spinner } from '../components/ui/Spinner';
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
    <div className="max-w-2xl w-full mx-auto px-4 py-10">
      <Card hoverEffect={false} className="space-y-6">
        <h1 className="font-heading font-bold text-2xl text-white">Edit incident</h1>
        {isPending ? (
          <Spinner label="Loading incident…" />
        ) : isError ? (
          <Alert>{getApiErrorMessage(error)}</Alert>
        ) : user && canEditReport(incident, user) ? (
          <ReportIncidentForm incident={incident} />
        ) : (
          <Alert>Reports can only be edited by an admin, or by the reporter while open.</Alert>
        )}
      </Card>
    </div>
  );
};
