import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, X } from 'lucide-react';
import { useIncidentRealtime, type IncidentNotice } from '../hooks/useIncidentRealtime';

const DISMISS_AFTER_MS = 10000;

/**
 * Subscribes to real-time incident events and shows a notice when the user is assigned an
 * incident, or one they reported is assigned, verified or changes status.
 */
export const RealtimeNotifications: React.FC = () => {
  const [notice, setNotice] = useState<IncidentNotice | null>(null);
  useIncidentRealtime(setNotice);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), DISMISS_AFTER_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <div aria-live="polite" className="fixed bottom-4 right-4 z-[1000] max-w-sm">
      {notice && (
        <div className="surface-card rounded-xl border border-brand-200 p-4 flex gap-3 items-start">
          <BellRing className="h-5 w-5 text-brand-700 shrink-0" aria-hidden="true" />
          <div className="flex-1 text-sm">
            <p className="text-slate-800">{notice.text}</p>
            <Link
              to={`/incidents/${notice.incident.id}`}
              onClick={() => setNotice(null)}
              className="font-semibold text-brand-700 hover:underline"
            >
              {notice.incident.title}
            </Link>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
            className="text-slate-600 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
};
