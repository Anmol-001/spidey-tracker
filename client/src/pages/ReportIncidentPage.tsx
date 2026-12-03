import React from 'react';
import { Card } from '../components/ui/Card';
import { ReportIncidentForm } from '../features/incidents/components/ReportIncidentForm';

export const ReportIncidentPage: React.FC = () => (
  <div className="max-w-2xl w-full mx-auto px-4 py-10">
    <Card hoverEffect={false} className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-heading font-bold text-2xl text-white">Report an incident</h1>
        <p className="text-sm text-slate-400">
          Describe what happened and where. Responders will triage it and set its severity.
        </p>
      </div>
      <ReportIncidentForm />
    </Card>
  </div>
);
