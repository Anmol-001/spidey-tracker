import React from 'react';
import { formatTimestamp } from '../../../utils/formatters';
import {
  STATUS_LABELS,
  VERIFICATION_LABELS,
  type IncidentDetail,
  type IncidentHistoryEntry,
} from '../incident.types';

/** Display name for a user referenced by the incident ("you" for the viewer) */
export function personName(
  incident: IncidentDetail,
  userId: string,
  currentUserId: string,
): string {
  if (userId === currentUserId) return 'you';
  return incident.users[userId]?.username ?? 'a former user';
}

const FIELD_LABELS: Record<string, string> = {
  latitude: 'location',
  longitude: 'location',
  // A reporter's edit sends the report back for checking
  verification: 'verification (now unverified)',
};

function describe(entry: IncidentHistoryEntry, incident: IncidentDetail, me: string): string {
  const by = personName(incident, entry.actor, me);
  if (entry.action === 'updated') {
    const fields = new Set(entry.fields.map((f) => FIELD_LABELS[f] ?? f));
    return `Updated ${[...fields].join(', ')} by ${by}`;
  }
  if (entry.action === 'assigned') {
    const to = entry.assignee ? personName(incident, entry.assignee, me) : 'nobody';
    return `Assigned to ${to} by ${by}`;
  }
  if (entry.action === 'verification_changed' && entry.verification) {
    return `Marked ${VERIFICATION_LABELS[entry.verification].toLowerCase()} by ${by}`;
  }
  const from = entry.fromStatus ? STATUS_LABELS[entry.fromStatus] : '—';
  const to = entry.toStatus ? STATUS_LABELS[entry.toStatus] : '—';
  return `${from} → ${to} by ${by}`;
}

export interface IncidentTimelineProps {
  incident: IncidentDetail;
  currentUserId: string;
}

export const IncidentTimeline: React.FC<IncidentTimelineProps> = ({ incident, currentUserId }) => {
  const events = [
    {
      key: 'created',
      text: `Reported by ${personName(incident, incident.createdBy, currentUserId)}`,
      at: incident.createdAt,
    },
    ...incident.history.map((entry, i) => ({
      key: `${entry.at}-${i}`,
      text: describe(entry, incident, currentUserId),
      at: entry.at,
    })),
  ];

  return (
    <ol className="relative border-l border-slate-200 ml-2 space-y-4">
      {events.map((event) => (
        <li key={event.key} className="ml-4">
          <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full bg-brand-600/80 border border-slate-100" />
          <p className="text-sm text-slate-800">{event.text}</p>
          <time dateTime={event.at} className="text-xs text-slate-500">
            {formatTimestamp(event.at)}
          </time>
        </li>
      ))}
    </ol>
  );
};
