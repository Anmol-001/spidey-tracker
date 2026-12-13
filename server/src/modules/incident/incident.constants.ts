/**
 * Incident Status Constants
 */
export const INCIDENT_STATUS = {
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  RESOLVED: 'resolved',
} as const;

/**
 * Whether staff have confirmed a report. Independent of the status lifecycle:
 * `dismissed` marks a report as false, duplicate or otherwise not actionable.
 */
export const INCIDENT_VERIFICATION = {
  UNVERIFIED: 'unverified',
  VERIFIED: 'verified',
  DISMISSED: 'dismissed',
} as const;

/**
 * Incident Severity Levels
 */
export const INCIDENT_SEVERITY = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical',
} as const;

/**
 * Incident Categories
 */
export const INCIDENT_CATEGORY = {
  CRIME: 'crime',
  FIRE: 'fire',
  ACCIDENT: 'accident',
  MEDICAL: 'medical',
  NATURAL_DISASTER: 'natural_disaster',
  OTHER: 'other',
} as const;

/**
 * Incident History Actions (audit trail entries)
 */
export const INCIDENT_HISTORY_ACTION = {
  ASSIGNED: 'assigned',
  STATUS_CHANGED: 'status_changed',
  UPDATED: 'updated',
  VERIFICATION_CHANGED: 'verification_changed',
} as const;

/**
 * Photo attachments: accepted content types and the file extension each is stored with
 */
export const ATTACHMENT_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
} as const;

export const MAX_ATTACHMENTS = 5;
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

/**
 * Allowed status transitions. Any transition not listed is rejected.
 * Reopening a resolved incident is additionally restricted to admins (see IncidentService).
 */
export const INCIDENT_STATUS_TRANSITIONS: Record<
  (typeof INCIDENT_STATUS)[keyof typeof INCIDENT_STATUS],
  readonly (typeof INCIDENT_STATUS)[keyof typeof INCIDENT_STATUS][]
> = {
  [INCIDENT_STATUS.OPEN]: [INCIDENT_STATUS.IN_PROGRESS],
  [INCIDENT_STATUS.IN_PROGRESS]: [INCIDENT_STATUS.RESOLVED],
  [INCIDENT_STATUS.RESOLVED]: [INCIDENT_STATUS.OPEN],
};
