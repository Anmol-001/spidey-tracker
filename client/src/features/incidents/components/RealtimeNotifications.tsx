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
    <div
      aria-live="polite"
      className="fixed inset-x-3 bottom-3 z-[1000] sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[23rem]"
    >
      {notice && (
        <div className="flex animate-rise-in items-start gap-3 rounded-lg bg-ink p-4 text-white shadow-[0_8px_30px_rgba(23,48,44,0.28)]">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white/10">
            <BellRing className="h-4 w-4 text-kerb" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 text-sm">
            <p className="text-white/75">{notice.text}</p>
            <Link
              to={`/incidents/${notice.incident.id}`}
              onClick={() => setNotice(null)}
              className="mt-0.5 block font-semibold leading-snug text-white underline decoration-white/30 underline-offset-[3px] hover:decoration-white"
            >
              {notice.incident.title}
            </Link>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
            className="-m-1 rounded p-1 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
