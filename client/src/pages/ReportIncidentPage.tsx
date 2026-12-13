import React from 'react';
import { Card } from '../components/ui/Card';
import { ReportIncidentForm } from '../features/incidents/components/ReportIncidentForm';

export const ReportIncidentPage: React.FC = () => (
  <div className="max-w-2xl w-full mx-auto px-4 py-10">
    <Card hoverEffect={false} className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-heading font-bold text-2xl text-slate-900">Report an issue</h1>
        <p className="text-sm text-slate-600">
          Say what the problem is and where. Your ward team will check it, set its priority and send
          a field officer.
        </p>
      </div>
      <ReportIncidentForm />
    </Card>
  </div>
);
