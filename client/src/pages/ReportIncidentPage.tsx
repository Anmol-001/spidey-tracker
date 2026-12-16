import React from 'react';
import { PageHeader } from '../components/ui/PageHeader';
import { ReportIncidentForm } from '../features/incidents/components/ReportIncidentForm';

export const ReportIncidentPage: React.FC = () => (
  <div className="mx-auto w-full max-w-reading space-y-8 px-4 py-10 sm:px-6 sm:py-12">
    <PageHeader
      title="Report an issue"
      description="Say what the problem is and where. Your ward team will check it, set its priority and send a field officer."
    />
    <ReportIncidentForm />
  </div>
);
