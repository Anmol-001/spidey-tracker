import { z } from 'zod';
import {
  ATTACHMENT_KIND,
  INCIDENT_CATEGORY,
  INCIDENT_SORT,
  INCIDENT_SEVERITY,
  INCIDENT_STATUS,
  INCIDENT_VERIFICATION,
} from './incident.constants.js';
import { IncidentCategory, IncidentSeverity, IncidentStatus } from './incident.types.js';
import { requiredError } from '../../shared/utils/validation.util.js';

/**
 * MongoDB ObjectId Regex (24 hexadecimal characters)
 */
const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

/** Four comma-separated decimal numbers */
const BBOX_REGEX = /^-?\d+(\.\d+)?(,-?\d+(\.\d+)?){3}$/;

const severitySchema = z.enum(
  Object.values(INCIDENT_SEVERITY) as [IncidentSeverity, ...IncidentSeverity[]],
  { error: 'Invalid incident severity' },
);

/**
 * Validation schema for creating a new incident (POST /incidents)
 * Strict mode prevents unwanted properties like status, severity, createdBy, assignedTo.
 */
export const createIncidentSchema = z
  .object({
    title: z
      .string(requiredError('Title is required'))
      .trim()
      .min(3, 'Title must be at least 3 characters long')
      .max(100, 'Title cannot exceed 100 characters'),
    description: z
      .string(requiredError('Description is required'))
      .trim()
      .min(10, 'Description must be at least 10 characters long')
      .max(2000, 'Description cannot exceed 2000 characters'),
    category: z.enum(
      Object.values(INCIDENT_CATEGORY) as [IncidentCategory, ...IncidentCategory[]],
      { error: 'Invalid incident category' },
    ),
    latitude: z
      .number(requiredError('Latitude is required'))
      .min(-90, 'Latitude must be between -90 and 90')
      .max(90, 'Latitude must be between -90 and 90'),
    longitude: z
      .number(requiredError('Longitude is required'))
      .min(-180, 'Longitude must be between -180 and 180')
      .max(180, 'Longitude must be between -180 and 180'),
    address: z.string().trim().max(255, 'Address cannot exceed 255 characters').optional(),
  })
  .strict();

/** Map viewport "minLng,minLat,maxLng,maxLat"; minLng > maxLng crosses the antimeridian */
const bboxSchema = z
  .string()
  .trim()
  .regex(BBOX_REGEX, 'bbox must be "minLng,minLat,maxLng,maxLat"')
  .transform((value) => value.split(',').map(Number) as [number, number, number, number])
  .refine(
    ([minLng, minLat, maxLng, maxLat]) =>
      Math.abs(minLng) <= 180 && Math.abs(maxLng) <= 180 && minLat >= -90 && maxLat <= 90,
    'bbox coordinates are out of range',
  )
  .refine(([, minLat, , maxLat]) => minLat <= maxLat, 'bbox minLat cannot exceed maxLat');

/** Filters shared by the incident list (GET /incidents) and the map (GET /incidents/clusters) */
const incidentFilterShape = {
  status: z
    .enum(Object.values(INCIDENT_STATUS) as [IncidentStatus, ...IncidentStatus[]], {
      error: 'Invalid incident status filter',
    })
    .optional(),
  verification: z
    .enum(INCIDENT_VERIFICATION, { error: 'Invalid incident verification filter' })
    .optional(),
  severity: z
    .enum(Object.values(INCIDENT_SEVERITY) as [IncidentSeverity, ...IncidentSeverity[]], {
      error: 'Invalid incident severity filter',
    })
    .optional(),
  category: z
    .enum(Object.values(INCIDENT_CATEGORY) as [IncidentCategory, ...IncidentCategory[]], {
      error: 'Invalid incident category filter',
    })
    .optional(),
  assignedTo: z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid assignedTo user ID').optional(),
  createdBy: z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid createdBy user ID').optional(),
  bbox: bboxSchema.optional(),
  // Radius search: lat, lng and radiusKm together
  lat: z.coerce
    .number({ error: 'lat must be a number' })
    .min(-90, 'lat must be between -90 and 90')
    .max(90, 'lat must be between -90 and 90')
    .optional(),
  lng: z.coerce
    .number({ error: 'lng must be a number' })
    .min(-180, 'lng must be between -180 and 180')
    .max(180, 'lng must be between -180 and 180')
    .optional(),
  radiusKm: z.coerce
    .number({ error: 'radiusKm must be a number' })
    .positive('radiusKm must be positive')
    .max(20000, 'radiusKm cannot exceed 20000')
    .optional(),
};

const radiusParamsTogether = (q: {
  lat?: number | undefined;
  lng?: number | undefined;
  radiusKm?: number | undefined;
}) => [q.lat, q.lng, q.radiusKm].filter((v) => v === undefined).length % 3 === 0;
const RADIUS_PARAMS_ERROR = {
  error: 'lat, lng and radiusKm must be given together',
  path: ['radiusKm'],
};

/**
 * Validation schema for incident query parameters (GET /incidents)
 * Uses z.coerce to safely parse numeric values from URL search params.
 */
export const incidentQuerySchema = z
  .object({
    page: z.coerce
      .number({ error: 'Page must be a valid number' })
      .int('Page must be an integer')
      .min(1, 'Page must be at least 1')
      .default(1),
    limit: z.coerce
      .number({ error: 'Limit must be a valid number' })
      .int('Limit must be an integer')
      .min(1, 'Limit must be at least 1')
      .max(100, 'Limit cannot exceed 100')
      .default(20),
    sort: z
      .enum(INCIDENT_SORT, { error: 'sort must be newest or most_supported' })
      .default(INCIDENT_SORT.NEWEST),
    ...incidentFilterShape,
  })
  .strict()
  .refine(radiusParamsTogether, RADIUS_PARAMS_ERROR);

/**
 * Validation schema for map clusters (GET /incidents/clusters): the list filters plus the
 * map zoom, which sets how close incidents must be to share a cluster.
 */
export const incidentClusterQuerySchema = z
  .object({
    ...incidentFilterShape,
    zoom: z.coerce
      .number({ error: 'zoom must be a number' })
      .int('zoom must be an integer')
      .min(0, 'zoom must be between 0 and 22')
      .max(22, 'zoom must be between 0 and 22'),
  })
  .strict()
  .refine(radiusParamsTogether, RADIUS_PARAMS_ERROR);

/**
 * Validation schema for editing an incident (PATCH /incidents/:id).
 * Which fields a caller may change depends on their role (see IncidentService.updateIncident).
 */
export const updateIncidentSchema = createIncidentSchema
  .partial()
  .extend({ severity: severitySchema.optional() })
  .strict()
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one field to update');

/**
 * Validation schema for assigning an incident (PATCH /incidents/:id/assign)
 */
export const assignIncidentSchema = z
  .object({
    responderId: z
      .string(requiredError('Responder ID is required'))
      .trim()
      .regex(OBJECT_ID_REGEX, 'Invalid responder ID format'),
  })
  .strict();

/**
 * Validation schema for changing incident status (PATCH /incidents/:id/status)
 */
export const updateIncidentStatusSchema = z
  .object({
    status: z.enum(Object.values(INCIDENT_STATUS) as [IncidentStatus, ...IncidentStatus[]], {
      error: 'Invalid incident status',
    }),
  })
  .strict();

/**
 * Validation schema for verifying or dismissing a report (PATCH /incidents/:id/verification)
 */
export const updateIncidentVerificationSchema = z
  .object({
    verification: z.enum(INCIDENT_VERIFICATION, { error: 'Invalid incident verification' }),
  })
  .strict();

/**
 * Validation schema for incident ID route parameters (GET /incidents/:id)
 */
const incidentIdSchema = z
  .string(requiredError('Incident ID is required'))
  .trim()
  .regex(OBJECT_ID_REGEX, 'Invalid incident ID format');

export const incidentIdParamSchema = z.object({ id: incidentIdSchema }).strict();

/**
 * Validation schema for attachment routes (/incidents/:id/attachments/:attachmentId)
 */
export const attachmentParamSchema = z
  .object({
    id: incidentIdSchema,
    attachmentId: z.uuid({ error: 'Invalid attachment ID format' }),
  })
  .strict();

/**
 * Validation schema for photo uploads (POST /incidents/:id/attachments?kind=...)
 */
export const attachmentUploadQuerySchema = z
  .object({
    kind: z
      .enum(ATTACHMENT_KIND, { error: 'kind must be report or resolution' })
      .default(ATTACHMENT_KIND.REPORT),
  })
  .strict();

/**
 * Validation schema for dashboard statistics (GET /incidents/stats)
 * `tz` is the IANA time zone used to bucket incidents into calendar days.
 */
export const incidentStatsQuerySchema = z
  .object({
    tz: z
      .string()
      .trim()
      .max(64)
      .refine((tz) => {
        try {
          new Intl.DateTimeFormat('en-US', { timeZone: tz });
          return true;
        } catch {
          return false;
        }
      }, 'Invalid time zone')
      .default('UTC'),
  })
  .strict();

export type IncidentQueryInput = z.infer<typeof incidentQuerySchema>;
export type IncidentClusterQueryInput = z.infer<typeof incidentClusterQuerySchema>;
export type IncidentStatsQueryInput = z.infer<typeof incidentStatsQuerySchema>;
export type AttachmentUploadQueryInput = z.infer<typeof attachmentUploadQuerySchema>;
export type IncidentIdParamInput = z.infer<typeof incidentIdParamSchema>;
export type UpdateIncidentInput = z.infer<typeof updateIncidentSchema>;
