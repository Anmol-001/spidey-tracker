import type { UserRole } from '../auth/auth.types';

// Mirrors server/src/modules/incident/incident.constants.ts
export const INCIDENT_STATUSES = ['open', 'in_progress', 'resolved'] as const;
export const INCIDENT_VERIFICATIONS = ['unverified', 'verified', 'dismissed'] as const;
export const INCIDENT_SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;
export const INCIDENT_CATEGORIES = [
  'roads',
  'garbage',
  'streetlights',
  'water_supply',
  'drainage',
  'stray_animals',
  'trees',
  'other',
] as const;
export const INCIDENT_SORTS = ['newest', 'most_supported'] as const;

export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];
export type IncidentVerification = (typeof INCIDENT_VERIFICATIONS)[number];
export type IncidentSeverity = (typeof INCIDENT_SEVERITIES)[number];
export type IncidentCategory = (typeof INCIDENT_CATEGORIES)[number];
export type IncidentSort = (typeof INCIDENT_SORTS)[number];

export const STATUS_LABELS: Record<IncidentStatus, string> = {
  open: 'Open',
  in_progress: 'In progress',
  resolved: 'Resolved',
};

export const VERIFICATION_LABELS: Record<IncidentVerification, string> = {
  unverified: 'Unverified',
  verified: 'Verified',
  dismissed: 'Dismissed',
};

export const SEVERITY_LABELS: Record<IncidentSeverity, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

export const CATEGORY_LABELS: Record<IncidentCategory, string> = {
  roads: 'Roads & potholes',
  garbage: 'Garbage & waste',
  streetlights: 'Streetlights',
  water_supply: 'Water supply',
  drainage: 'Drainage & sewage',
  stray_animals: 'Stray animals',
  trees: 'Trees',
  other: 'Other',
};

export const SORT_LABELS: Record<IncidentSort, string> = {
  newest: 'Newest first',
  most_supported: 'Most supported',
};

export interface Incident {
  id: string;
  title: string;
  description: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  status: IncidentStatus;
  /** Whether staff have confirmed the report; independent of status */
  verification: IncidentVerification;
  latitude: number;
  longitude: number;
  address: string | null;
  createdBy: string;
  assignedTo: string | null;
  /** How many residents backed the report ("me too") */
  supportCount: number;
  /** Whether the signed-in user backed it */
  supportedByMe: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IncidentHistoryEntry {
  action: 'assigned' | 'status_changed' | 'updated' | 'verification_changed';
  actor: string;
  fromStatus: IncidentStatus | null;
  toStatus: IncidentStatus | null;
  assignee: string | null;
  /** New value set by a `verification_changed` entry */
  verification: IncidentVerification | null;
  /** Fields changed by an `updated` entry */
  fields: string[];
  at: string;
}

/** Photo metadata; the image is downloaded with the access token (see AttachmentImage) */
export type AttachmentKind = 'report' | 'resolution';

export interface IncidentAttachment {
  id: string;
  /** `report`: the problem as found; `resolution`: the finished work */
  kind: AttachmentKind;
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
  size: number;
  uploadedBy: string;
  uploadedAt: string;
}

/** Photos allowed per kind; mirrors MAX_ATTACHMENTS in server/src/modules/incident/incident.constants.ts */
export const MAX_ATTACHMENTS = 5;

/** POST/DELETE /api/v1/incidents/:id/support */
export interface IncidentSupport {
  id: string;
  supportCount: number;
  supportedByMe: boolean;
}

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
  /** Unresolved incidents nobody is assigned to, except dismissed reports */
  unassigned: number;
  /** Reports per calendar day (YYYY-MM-DD in the requested time zone), oldest first */
  daily: { date: string; reported: number }[];
  /** Active responders plus anyone holding incidents, busiest first */
  workload: { id: string; username: string; active: number; resolved: number }[];
}

/** Query parameters accepted by GET /api/v1/incidents */
export interface IncidentFilters {
  page?: number;
  sort?: IncidentSort;
  status?: IncidentStatus;
  verification?: IncidentVerification;
  severity?: IncidentSeverity;
  category?: IncidentCategory;
  assignedTo?: string;
  createdBy?: string;
  limit?: number;
  /** Map viewport "minLng,minLat,maxLng,maxLat" */
  bbox?: string;
}

/** Query parameters accepted by GET /api/v1/incidents/clusters */
export type IncidentClusterParams = Omit<IncidentFilters, 'page' | 'limit' | 'sort'> & {
  /** Map zoom: sets how close incidents must be to share a cluster */
  zoom: number;
  /** Radius search: all three together */
  lat?: number;
  lng?: number;
  radiusKm?: number;
};

/** Incidents close together on screen at the requested zoom */
export interface IncidentCluster {
  /** Average position of the incidents in the cluster */
  latitude: number;
  longitude: number;
  count: number;
  /** Smallest box holding every incident in the cluster */
  bounds: { south: number; west: number; north: number; east: number };
  /** The incident itself when the cluster holds just one */
  incident: Pick<Incident, 'id' | 'title' | 'status'> | null;
}

/** GET /api/v1/incidents/clusters */
export interface IncidentClusters {
  clusters: IncidentCluster[];
  /** Matching incidents in the area, including any beyond the cluster cap */
  total: number;
}
