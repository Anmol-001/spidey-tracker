import type { UserRole } from '../auth/auth.types';

// Mirrors server/src/modules/incident/incident.constants.ts
export const INCIDENT_STATUSES = ['open', 'in_progress', 'resolved'] as const;
export const INCIDENT_SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;
export const INCIDENT_CATEGORIES = [
  'crime',
  'fire',
  'accident',
  'medical',
  'natural_disaster',
  'other',
] as const;

export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];
export type IncidentSeverity = (typeof INCIDENT_SEVERITIES)[number];
export type IncidentCategory = (typeof INCIDENT_CATEGORIES)[number];

export const STATUS_LABELS: Record<IncidentStatus, string> = {
  open: 'Open',
  in_progress: 'In progress',
  resolved: 'Resolved',
};

export const SEVERITY_LABELS: Record<IncidentSeverity, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

export const CATEGORY_LABELS: Record<IncidentCategory, string> = {
  crime: 'Crime',
  fire: 'Fire',
  accident: 'Accident',
  medical: 'Medical',
  natural_disaster: 'Natural disaster',
  other: 'Other',
};

export interface Incident {
  id: string;
  title: string;
  description: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  status: IncidentStatus;
  latitude: number;
  longitude: number;
  address: string | null;
  createdBy: string;
  assignedTo: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IncidentHistoryEntry {
  action: 'assigned' | 'status_changed' | 'updated';
  actor: string;
  fromStatus: IncidentStatus | null;
  toStatus: IncidentStatus | null;
  assignee: string | null;
  /** Fields changed by an `updated` entry */
  fields: string[];
  at: string;
}

/** Photo metadata; the image is downloaded with the access token (see AttachmentImage) */
export interface IncidentAttachment {
  id: string;
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
  size: number;
  uploadedBy: string;
  uploadedAt: string;
}

/** Mirrors MAX_ATTACHMENTS in server/src/modules/incident/incident.constants.ts */
export const MAX_ATTACHMENTS = 5;

/** Fields accepted by PATCH /api/v1/incidents/:id (who may change which is enforced server-side) */
export type IncidentChanges = Partial<
  Pick<Incident, 'title' | 'description' | 'category' | 'severity' | 'latitude' | 'longitude'> & {
    address: string;
  }
>;

export interface IncidentUserSummary {
  id: string;
  username: string;
  role: UserRole;
}

export interface IncidentDetail extends Incident {
  history: IncidentHistoryEntry[];
  attachments: IncidentAttachment[];
  /** Public identity of every user the incident references, keyed by ID */
  users: Record<string, IncidentUserSummary>;
}

/** GET /api/v1/incidents/stats: counts cover every incident */
export interface IncidentStats {
  total: number;
  byStatus: Record<IncidentStatus, number>;
  bySeverity: Record<IncidentSeverity, number>;
  byCategory: Record<IncidentCategory, number>;
  /** Unresolved incidents nobody is assigned to */
  unassigned: number;
  /** Reports per calendar day (YYYY-MM-DD in the requested time zone), oldest first */
  daily: { date: string; reported: number }[];
  /** Active responders plus anyone holding incidents, busiest first */
  workload: { id: string; username: string; active: number; resolved: number }[];
}

/** Query parameters accepted by GET /api/v1/incidents */
export interface IncidentFilters {
  page?: number;
  status?: IncidentStatus;
  severity?: IncidentSeverity;
  category?: IncidentCategory;
  assignedTo?: string;
  createdBy?: string;
  limit?: number;
  /** Map viewport "minLng,minLat,maxLng,maxLat" */
  bbox?: string;
}
