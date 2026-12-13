import {
  AttachmentKind,
  AttachmentType,
  IncidentCategory,
  IncidentHistoryAction,
  IncidentSeverity,
  IncidentStatus,
  IncidentVerification,
} from './incident.types.js';
import { PaginationMetaDto } from '../../shared/types/api.types.js';
import { UserRole } from '../user/user.types.js';

/**
 * Data Transfer Object for creating a new incident (Client Request)
 */
export interface CreateIncidentDto {
  title: string;
  description: string;
  category: IncidentCategory;
  latitude: number;
  longitude: number;
  address?: string;
}

/**
 * Data Transfer Object for incident responses (Sanitized API Output)
 */
export interface IncidentResponseDto {
  id: string;
  title: string;
  description: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  status: IncidentStatus;
  verification: IncidentVerification;
  latitude: number;
  longitude: number;
  address?: string | null;
  createdBy: string;
  assignedTo?: string | null;
  /** How many users backed the report ("me too") */
  supportCount: number;
  /** Whether the requesting user backed it */
  supportedByMe: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Incident fields broadcast to every client: no per-viewer fields
 */
export type IncidentSummaryDto = Omit<IncidentResponseDto, 'supportedByMe'>;

/**
 * Data Transfer Object for an incident audit trail entry
 */
export interface IncidentHistoryEntryDto {
  action: IncidentHistoryAction;
  actor: string;
  fromStatus: IncidentStatus | null;
  toStatus: IncidentStatus | null;
  assignee: string | null;
  /** New value set by a `verification_changed` entry (null for other actions) */
  verification: IncidentVerification | null;
  /** Fields changed by an `updated` entry (empty for other actions) */
  fields: string[];
  at: string;
}

/**
 * Photo metadata; the image itself is served by GET /incidents/:id/attachments/:attachmentId
 */
export interface IncidentAttachmentDto {
  id: string;
  /** `report`: the problem as found; `resolution`: the finished work */
  kind: AttachmentKind;
  contentType: AttachmentType;
  size: number;
  uploadedBy: string;
  uploadedAt: string;
}

/**
 * Data Transfer Object for incident detail/mutation responses (includes audit trail)
 */
export interface IncidentDetailResponseDto extends IncidentResponseDto {
  history: IncidentHistoryEntryDto[];
  attachments: IncidentAttachmentDto[];
  /** Public identity (username, role) of every user referenced by the incident, keyed by ID */
  users: Record<string, IncidentUserSummaryDto>;
}

/**
 * Public user summary embedded in incident details (no email or account state)
 */
export interface IncidentUserSummaryDto {
  id: string;
  username: string;
  role: UserRole;
}

/**
 * Data Transfer Object for assigning an incident to a responder
 */
export interface AssignIncidentDto {
  responderId: string;
}

/**
 * Data Transfer Object for changing an incident's status
 */
export interface UpdateIncidentStatusDto {
  status: IncidentStatus;
}

/**
 * Data Transfer Object for verifying or dismissing an incident report
 */
export interface UpdateIncidentVerificationDto {
  verification: IncidentVerification;
}

/**
 * Data Transfer Object for query parameters when retrieving incidents
 */
export interface IncidentQueryDto {
  page: number;
  limit: number;
  status?: IncidentStatus;
  verification?: IncidentVerification;
  severity?: IncidentSeverity;
  category?: IncidentCategory;
  assignedTo?: string;
  createdBy?: string;
}

/**
 * Data Transfer Object for paginated incident list response
 */
export interface PaginatedIncidentsResponseDto {
  items: IncidentResponseDto[];
  pagination: PaginationMetaDto;
}

/**
 * A map cluster: incidents close together on screen at the requested zoom
 */
export interface IncidentClusterDto {
  /** Average position of the incidents in the cluster */
  latitude: number;
  longitude: number;
  count: number;
  /** Smallest box holding every incident in the cluster */
  bounds: { south: number; west: number; north: number; east: number };
  /** The incident itself when the cluster holds just one */
  incident: Pick<IncidentResponseDto, 'id' | 'title' | 'status'> | null;
}

/**
 * Data Transfer Object for backing a report (POST / DELETE /incidents/:id/support)
 */
export interface IncidentSupportResponseDto {
  id: string;
  supportCount: number;
  supportedByMe: boolean;
}

/**
 * Data Transfer Object for map clusters (GET /incidents/clusters)
 */
export interface IncidentClustersResponseDto {
  clusters: IncidentClusterDto[];
  /** Matching incidents in the area, including any left out by the cluster cap */
  total: number;
}

/**
 * Data Transfer Object for dashboard statistics (all counts cover every incident)
 */
export interface IncidentStatsResponseDto {
  total: number;
  byStatus: Record<IncidentStatus, number>;
  bySeverity: Record<IncidentSeverity, number>;
  byCategory: Record<IncidentCategory, number>;
  /** Unresolved incidents nobody is assigned to, except dismissed reports */
  unassigned: number;
  /** Incidents reported per calendar day (in the requested time zone), oldest first, 14 days */
  daily: { date: string; reported: number }[];
  /** Active responders plus anyone holding incidents, busiest first */
  workload: { id: string; username: string; active: number; resolved: number }[];
}
