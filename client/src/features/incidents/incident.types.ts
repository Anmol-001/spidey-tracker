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
  action: 'assigned' | 'status_changed';
  actor: string;
  fromStatus: IncidentStatus | null;
  toStatus: IncidentStatus | null;
  assignee: string | null;
  at: string;
}

export interface IncidentUserSummary {
  id: string;
  username: string;
  role: UserRole;
}

export interface IncidentDetail extends Incident {
  history: IncidentHistoryEntry[];
  /** Public identity of every user the incident references, keyed by ID */
  users: Record<string, IncidentUserSummary>;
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
}
