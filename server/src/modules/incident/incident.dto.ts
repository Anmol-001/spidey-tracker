import {
  AttachmentType,
  IncidentCategory,
  IncidentHistoryAction,
  IncidentSeverity,
  IncidentStatus,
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
  latitude: number;
  longitude: number;
  address?: string | null;
  createdBy: string;
  assignedTo?: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Data Transfer Object for an incident audit trail entry
 */
export interface IncidentHistoryEntryDto {
  action: IncidentHistoryAction;
  actor: string;
  fromStatus: IncidentStatus | null;
  toStatus: IncidentStatus | null;
  assignee: string | null;
  /** Fields changed by an `updated` entry (empty for other actions) */
  fields: string[];
  at: string;
}

/**
 * Photo metadata; the image itself is served by GET /incidents/:id/attachments/:attachmentId
 */
export interface IncidentAttachmentDto {
  id: string;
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
 * Data Transfer Object for query parameters when retrieving incidents
 */
export interface IncidentQueryDto {
  page: number;
  limit: number;
  status?: IncidentStatus;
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
 * Data Transfer Object for dashboard statistics (all counts cover every incident)
 */
export interface IncidentStatsResponseDto {
  total: number;
  byStatus: Record<IncidentStatus, number>;
  bySeverity: Record<IncidentSeverity, number>;
  byCategory: Record<IncidentCategory, number>;
  /** Unresolved incidents nobody is assigned to */
  unassigned: number;
  /** Incidents reported per calendar day (in the requested time zone), oldest first, 14 days */
  daily: { date: string; reported: number }[];
  /** Active responders plus anyone holding incidents, busiest first */
  workload: { id: string; username: string; active: number; resolved: number }[];
}
