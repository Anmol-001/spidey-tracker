import { randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { QueryFilter, Types } from 'mongoose';
import { Incident } from './incident.model.js';
import { incidentEvents } from './incident.events.js';
import {
  AssignIncidentDto,
  CreateIncidentDto,
  IncidentDetailResponseDto,
  IncidentClustersResponseDto,
  IncidentResponseDto,
  IncidentStatsResponseDto,
  IncidentSupportResponseDto,
  PaginatedIncidentsResponseDto,
  UpdateIncidentStatusDto,
  UpdateIncidentVerificationDto,
} from './incident.dto.js';
import {
  ATTACHMENT_KIND,
  ATTACHMENT_TYPES,
  INCIDENT_CATEGORY,
  INCIDENT_STATUS,
  INCIDENT_SEVERITY,
  INCIDENT_HISTORY_ACTION,
  INCIDENT_STATUS_TRANSITIONS,
  INCIDENT_SORT,
  INCIDENT_VERIFICATION,
  MAX_ATTACHMENTS,
} from './incident.constants.js';
import {
  AttachmentKind,
  AttachmentType,
  IIncident,
  IIncidentAttachment,
  IIncidentDocument,
  IncidentStatus,
} from './incident.types.js';
import {
  IncidentClusterQueryInput,
  IncidentQueryInput,
  IncidentStatsQueryInput,
  UpdateIncidentInput,
} from './incident.validation.js';
import { User } from '../user/user.model.js';
import { USER_ROLES, UserRole } from '../user/user.types.js';
import { ApiError } from '../../shared/utils/apiError.js';
import { buildPaginationMeta } from '../../shared/utils/pagination.js';
import { config } from '../../shared/config/config.js';

/** Mean Earth radius used by MongoDB to convert distances to radians ($centerSphere) */
const EARTH_RADIUS_KM = 6378.1;

/** Fields the reporter may edit while the incident is open; triage fields for the assignee */
const REPORTER_FIELDS = ['title', 'description', 'category', 'address', 'latitude', 'longitude'];
const TRIAGE_FIELDS = ['severity', 'category'];

type Actor = { id: string; role: UserRole };

/** Where an attachment's bytes live on disk (the ID is a server-generated UUID) */
function attachmentFile(attachment: Pick<IIncidentAttachment, 'id' | 'contentType'>): string {
  return path.join(config.uploadsDir, attachment.id + ATTACHMENT_TYPES[attachment.contentType]);
}

/** Identifies an image by its magic bytes; the client's Content-Type is not trusted */
function detectImageType(file: Buffer): AttachmentType | null {
  if (file.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (file.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'image/png';
  }
  if (
    file.subarray(0, 4).toString('latin1') === 'RIFF' &&
    file.subarray(8, 12).toString('latin1') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

/** Days covered by the dashboard's "reported per day" series */
const STATS_DAYS = 14;

/** Map clusters group incidents within one grid cell this many pixels wide (256 px tiles) */
const CLUSTER_CELL_PX = 64;
/** From this zoom up (streets, ~1 km across) every incident is shown on its own */
const UNCLUSTERED_ZOOM = 17;
/** Response cap; a real viewport holds far fewer cells */
const MAX_CLUSTERS = 500;

type ClusterRow = {
  count: number;
  latitude: number;
  longitude: number;
  south: number;
  west: number;
  north: number;
  east: number;
  first: { _id: Types.ObjectId; title: string; status: IncidentStatus };
};

type GroupCount = { _id: string; count: number };

/** Counts per enum value, zero for values no incident has */
function countBy<K extends string>(keys: K[], rows: GroupCount[]): Record<K, number> {
  const counts = Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>;
  for (const row of rows) counts[row._id as K] = row.count;
  return counts;
}

type IncidentRecord = Omit<IIncident, 'history' | 'attachments' | 'supporters' | 'supportCount'> & {
  _id: Types.ObjectId;
  history?: IIncident['history'];
  attachments?: IIncident['attachments'];
  // Missing on incidents stored before support existed (lean skips defaults) and on list reads
  supporters?: IIncident['supporters'];
  supportCount?: number;
};

/** Photos stored before kinds existed show the problem as reported */
function kindOf(attachment: Pick<IIncidentAttachment, 'kind'>): AttachmentKind {
  return attachment.kind ?? ATTACHMENT_KIND.REPORT;
}

/** Whether the viewer backed this incident; needs the `supporters` field loaded */
function isSupportedBy(doc: IncidentRecord, viewerId: string): boolean {
  return (doc.supporters ?? []).some((supporter) => supporter.toString() === viewerId);
}

/**
 * Maps a persisted incident to its sanitized response DTO
 *
 * @param supportedByMe - Whether the requesting user backed the incident
 */
function toIncidentResponseDto(doc: IncidentRecord, supportedByMe = false): IncidentResponseDto {
  return {
    id: doc._id.toString(),
    title: doc.title,
    description: doc.description,
    category: doc.category,
    severity: doc.severity,
    status: doc.status,
    verification: doc.verification,
    latitude: doc.latitude,
    longitude: doc.longitude,
    address: doc.address ?? null,
    createdBy: doc.createdBy.toString(),
    assignedTo: doc.assignedTo ? doc.assignedTo.toString() : null,
    supportCount: doc.supportCount ?? 0,
    supportedByMe,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

/**
 * Maps a persisted incident to its detail DTO, including the audit trail
 *
 * @param viewerId - The requesting user, for `supportedByMe`
 */
async function toIncidentDetailResponseDto(
  doc: IncidentRecord,
  viewerId: string,
): Promise<IncidentDetailResponseDto> {
  const base = {
    ...toIncidentResponseDto(doc, isSupportedBy(doc, viewerId)),
    history: (doc.history ?? []).map((entry) => ({
      action: entry.action,
      actor: entry.actor.toString(),
      fromStatus: entry.fromStatus ?? null,
      toStatus: entry.toStatus ?? null,
      assignee: entry.assignee ? entry.assignee.toString() : null,
      verification: entry.verification ?? null,
      fields: entry.fields ?? [],
      at: entry.at.toISOString(),
    })),
    attachments: (doc.attachments ?? []).map((a) => ({
      id: a.id,
      kind: kindOf(a),
      contentType: a.contentType,
      size: a.size,
      uploadedBy: a.uploadedBy.toString(),
      uploadedAt: a.uploadedAt.toISOString(),
    })),
  };

  const ids = new Set<string>([base.createdBy]);
  if (base.assignedTo) ids.add(base.assignedTo);
  for (const entry of base.history) {
    ids.add(entry.actor);
    if (entry.assignee) ids.add(entry.assignee);
  }
  for (const attachment of base.attachments) ids.add(attachment.uploadedBy);

  const users = await User.find({ _id: { $in: [...ids] } })
    .select('_id username role')
    .lean()
    .exec();

  return {
    ...base,
    users: Object.fromEntries(
      users.map((u) => [
        u._id.toString(),
        { id: u._id.toString(), username: u.username, role: u.role },
      ]),
    ),
  };
}

/**
 * MongoDB filter for the list and map queries (attribute, bounding-box and radius filters)
 */
function buildIncidentFilter(
  query: Omit<IncidentQueryInput, 'page' | 'limit' | 'sort'>,
): QueryFilter<IIncidentDocument> {
  const filter: QueryFilter<IIncidentDocument> = {};

  if (query.status) {
    filter.status = query.status;
  }
  if (query.verification) {
    filter.verification = query.verification;
  }
  if (query.severity) {
    filter.severity = query.severity;
  }
  if (query.category) {
    filter.category = query.category;
  }
  if (query.assignedTo) {
    filter.assignedTo = new Types.ObjectId(query.assignedTo);
  }
  if (query.createdBy) {
    filter.createdBy = new Types.ObjectId(query.createdBy);
  }
  if (query.bbox) {
    const [minLng, minLat, maxLng, maxLat] = query.bbox;
    filter.latitude = { $gte: minLat, $lte: maxLat };
    if (minLng <= maxLng) {
      filter.longitude = { $gte: minLng, $lte: maxLng };
    } else {
      filter.$or = [{ longitude: { $gte: minLng } }, { longitude: { $lte: maxLng } }];
    }
  }
  if (query.lat !== undefined && query.lng !== undefined && query.radiusKm !== undefined) {
    filter.location = {
      $geoWithin: {
        $centerSphere: [[query.lng, query.lat], query.radiusKm / EARTH_RADIUS_KM],
      },
    };
  }
  return filter;
}

/**
 * Incident Service handling business logic for incident management
 */
export class IncidentService {
  /**
   * Creates a new incident report with server-controlled defaults
   *
   * @param input - Validated client payload
   * @param userId - Unique identifier of the authenticated user creating the report
   * @returns Sanitized IncidentResponseDto
   */
  public async createIncident(
    input: CreateIncidentDto,
    userId: string,
  ): Promise<IncidentResponseDto> {
    const incident = await Incident.create({
      title: input.title,
      description: input.description,
      category: input.category,
      latitude: input.latitude,
      longitude: input.longitude,
      address: input.address ?? null,
      createdBy: new Types.ObjectId(userId),
      status: INCIDENT_STATUS.OPEN,
      severity: INCIDENT_SEVERITY.MEDIUM,
      assignedTo: null,
    });

    const dto = toIncidentResponseDto(incident);
    incidentEvents.created(dto);
    return dto;
  }

  /**
   * Retrieves a paginated and filtered list of incident reports
   *
   * @param query - Validated query parameters containing pagination, ordering and filters
   * @param viewerId - The requesting user, for `supportedByMe`
   * @returns Paginated incident list with metadata
   */
  public async getIncidents(
    query: IncidentQueryInput,
    viewerId: string,
  ): Promise<PaginatedIncidentsResponseDto> {
    const filter = buildIncidentFilter(query);
    const skip = (query.page - 1) * query.limit;
    const sort: Record<string, 1 | -1> =
      query.sort === INCIDENT_SORT.MOST_SUPPORTED
        ? { supportCount: -1, createdAt: -1, _id: -1 }
        : { createdAt: -1, _id: -1 };

    const [docs, total] = await Promise.all([
      Incident.find(filter)
        // The supporter list can be long; whether the viewer is on it is looked up below
        .select('-history -attachments -location -supporters')
        .sort(sort)
        .skip(skip)
        .limit(query.limit)
        .lean()
        .exec(),
      Incident.countDocuments(filter).exec(),
    ]);

    const supported = new Set(
      (
        await Incident.find({
          _id: { $in: docs.map((doc) => doc._id) },
          supporters: new Types.ObjectId(viewerId),
        })
          .distinct('_id')
          .exec()
      ).map((id) => id.toString()),
    );

    return {
      items: docs.map((doc) => toIncidentResponseDto(doc, supported.has(doc._id.toString()))),
      pagination: buildPaginationMeta(query.page, query.limit, total),
    };
  }

  /**
   * Groups the matching incidents into map clusters: incidents in the same grid cell (about
   * CLUSTER_CELL_PX on screen at the given zoom) share one cluster.
   *
   * @param query - Validated filters, visible area and map zoom
   * @returns Clusters (largest first, capped) and the total number of matching incidents
   */
  public async getIncidentClusters(
    query: IncidentClusterQueryInput,
  ): Promise<IncidentClustersResponseDto> {
    // Web Mercator, as Leaflet draws the map: x and y run from 0 to 1 across the world
    const cellsAcross = (256 / CLUSTER_CELL_PX) * 2 ** query.zoom;
    const latRad = { $degreesToRadians: { $min: [85, { $max: [-85, '$latitude'] }] } };
    const x = { $divide: [{ $add: ['$longitude', 180] }, 360] };
    const y = {
      $divide: [
        {
          $subtract: [
            1,
            {
              $divide: [
                { $ln: { $tan: { $add: [Math.PI / 4, { $divide: [latRad, 2] }] } } },
                Math.PI,
              ],
            },
          ],
        },
        2,
      ],
    };
    const cell =
      query.zoom >= UNCLUSTERED_ZOOM
        ? '$_id'
        : {
            x: { $floor: { $multiply: [x, cellsAcross] } },
            y: { $floor: { $multiply: [y, cellsAcross] } },
          };

    const [result] = await Incident.aggregate<{
      clusters: ClusterRow[];
      total: { count: number }[];
    }>([
      { $match: buildIncidentFilter(query) },
      {
        $group: {
          _id: cell,
          count: { $sum: 1 },
          latitude: { $avg: '$latitude' },
          longitude: { $avg: '$longitude' },
          south: { $min: '$latitude' },
          north: { $max: '$latitude' },
          west: { $min: '$longitude' },
          east: { $max: '$longitude' },
          first: { $first: { _id: '$_id', title: '$title', status: '$status' } },
        },
      },
      {
        $facet: {
          clusters: [{ $sort: { count: -1, _id: 1 } }, { $limit: MAX_CLUSTERS }],
          total: [{ $group: { _id: null, count: { $sum: '$count' } } }],
        },
      },
    ]).exec();
    // $facet always emits exactly one document
    const { clusters, total } = result!;

    return {
      total: total[0]?.count ?? 0,
      clusters: clusters.map((c) => ({
        latitude: c.latitude,
        longitude: c.longitude,
        count: c.count,
        bounds: { south: c.south, west: c.west, north: c.north, east: c.east },
        incident:
          c.count === 1
            ? { id: c.first._id.toString(), title: c.first.title, status: c.first.status }
            : null,
      })),
    };
  }

  /**
   * Retrieves a single incident report by unique ID
   *
   * @param id - 24-character hexadecimal incident ID
   * @param viewerId - The requesting user, for `supportedByMe`
   * @returns Sanitized IncidentDetailResponseDto including audit trail
   * @throws ApiError 404 if incident does not exist
   */
  public async getIncidentById(id: string, viewerId: string): Promise<IncidentDetailResponseDto> {
    const doc = await Incident.findById(id).lean().exec();

    if (!doc) {
      throw ApiError.notFound('Incident not found');
    }

    return await toIncidentDetailResponseDto(doc, viewerId);
  }

  /**
   * Aggregates dashboard statistics over all incidents
   *
   * @param query - Validated query holding the IANA time zone for day buckets
   * @returns Counts by status / severity / category, daily reports and responder workload
   */
  public async getIncidentStats({
    tz,
  }: IncidentStatsQueryInput): Promise<IncidentStatsResponseDto> {
    const now = new Date();
    const today = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
      })
        .formatToParts(now)
        .map(({ type, value }) => [type, Number(value)]),
    ) as Record<'year' | 'month' | 'day', number>;
    // Calendar arithmetic on the local date (held as UTC) skips DST: each day appears once
    const days = Array.from({ length: STATS_DAYS }, (_, i) =>
      new Date(Date.UTC(today.year, today.month - 1, today.day - STATS_DAYS + 1 + i))
        .toISOString()
        .slice(0, 10),
    );
    // One spare day covers any UTC offset; buckets outside `days` are dropped below
    const since = new Date(now.getTime() - (STATS_DAYS + 1) * 24 * 60 * 60 * 1000);

    // shortcut: $facet scans every incident per call; precompute or cache past ~100k incidents
    const [facets] = await Incident.aggregate<{
      byStatus: GroupCount[];
      bySeverity: GroupCount[];
      byCategory: GroupCount[];
      unassigned: { count: number }[];
      daily: GroupCount[];
      workload: { _id: Types.ObjectId; active: number; resolved: number }[];
    }>([
      {
        $facet: {
          byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          bySeverity: [{ $group: { _id: '$severity', count: { $sum: 1 } } }],
          byCategory: [{ $group: { _id: '$category', count: { $sum: 1 } } }],
          unassigned: [
            {
              $match: {
                status: { $ne: INCIDENT_STATUS.RESOLVED },
                verification: { $ne: INCIDENT_VERIFICATION.DISMISSED },
                assignedTo: null,
              },
            },
            { $count: 'count' },
          ],
          daily: [
            { $match: { createdAt: { $gte: since } } },
            {
              $group: {
                _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: tz } },
                count: { $sum: 1 },
              },
            },
          ],
          workload: [
            { $match: { assignedTo: { $ne: null } } },
            {
              $group: {
                _id: '$assignedTo',
                active: {
                  $sum: { $cond: [{ $eq: ['$status', INCIDENT_STATUS.RESOLVED] }, 0, 1] },
                },
                resolved: {
                  $sum: { $cond: [{ $eq: ['$status', INCIDENT_STATUS.RESOLVED] }, 1, 0] },
                },
              },
            },
          ],
        },
      },
    ]).exec();
    // $facet always emits exactly one document, even for an empty collection
    const { byStatus, bySeverity, byCategory, unassigned, daily, workload } = facets!;

    // Idle active responders are listed too: dispatchers need to see who is free
    const loads = new Map(workload.map((w) => [w._id.toString(), w]));
    const users = await User.find({
      $or: [
        { role: USER_ROLES.RESPONDER, isActive: true },
        { _id: { $in: workload.map((w) => w._id) } },
      ],
    })
      .select('_id username')
      .lean()
      .exec();

    const reported = new Map(daily.map((row) => [row._id, row.count]));
    const statusCounts = countBy(Object.values(INCIDENT_STATUS), byStatus);

    return {
      total: Object.values(statusCounts).reduce((sum, n) => sum + n, 0),
      byStatus: statusCounts,
      bySeverity: countBy(Object.values(INCIDENT_SEVERITY), bySeverity),
      byCategory: countBy(Object.values(INCIDENT_CATEGORY), byCategory),
      unassigned: unassigned[0]?.count ?? 0,
      daily: days.map((date) => ({ date, reported: reported.get(date) ?? 0 })),
      workload: users
        .map((u) => {
          const load = loads.get(u._id.toString());
          return {
            id: u._id.toString(),
            username: u.username,
            active: load?.active ?? 0,
            resolved: load?.resolved ?? 0,
          };
        })
        .sort((a, b) => b.active - a.active || a.username.localeCompare(b.username)),
    };
  }

  /**
   * Assigns (or reassigns) an incident to an active responder
   *
   * @param id - Incident ID
   * @param input - Validated payload containing the responder ID
   * @param actorId - ID of the admin performing the assignment
   * @returns Updated IncidentDetailResponseDto
   * @throws ApiError 400 if the target is not an active responder
   * @throws ApiError 404 if incident does not exist
   * @throws ApiError 409 if the incident is resolved
   */
  public async assignIncident(
    id: string,
    input: AssignIncidentDto,
    actorId: string,
  ): Promise<IncidentDetailResponseDto> {
    const responder = await User.findById(input.responderId).select('role isActive').lean().exec();

    if (!responder || responder.role !== USER_ROLES.RESPONDER || responder.isActive !== true) {
      throw ApiError.badRequest('Assignee must be an active responder');
    }

    // Atomic conditional update: never assign an incident that was resolved concurrently
    const doc = await Incident.findOneAndUpdate(
      { _id: id, status: { $ne: INCIDENT_STATUS.RESOLVED } },
      {
        $set: { assignedTo: responder._id },
        $push: {
          history: {
            action: INCIDENT_HISTORY_ACTION.ASSIGNED,
            actor: new Types.ObjectId(actorId),
            assignee: responder._id,
            at: new Date(),
          },
        },
      },
      { returnDocument: 'after', runValidators: true },
    )
      .lean()
      .exec();

    if (!doc) {
      if (!(await Incident.exists({ _id: id }))) {
        throw ApiError.notFound('Incident not found');
      }
      throw new ApiError(409, 'Resolved incidents cannot be reassigned', 'CONFLICT');
    }

    const detail = await toIncidentDetailResponseDto(doc, actorId);
    incidentEvents.updated(detail);
    incidentEvents.assigned(detail, input.responderId);
    incidentEvents.progress(detail, INCIDENT_HISTORY_ACTION.ASSIGNED, actorId);
    return detail;
  }

  /**
   * Transitions an incident to a new status according to the lifecycle rules
   *
   * @param id - Incident ID
   * @param input - Validated payload containing the target status
   * @param actor - Authenticated user identity performing the change
   * @returns Updated IncidentDetailResponseDto
   * @throws ApiError 403 if the actor is neither admin nor the assigned responder,
   *   or a non-admin attempts to reopen a resolved incident
   * @throws ApiError 404 if incident does not exist
   * @throws ApiError 409 for invalid transitions, unassigned starts, resolving without a photo
   *   of the finished work, or concurrent modification
   */
  public async updateIncidentStatus(
    id: string,
    input: UpdateIncidentStatusDto,
    actor: { id: string; role: UserRole },
  ): Promise<IncidentDetailResponseDto> {
    const current = await Incident.findById(id)
      .select('status assignedTo attachments.kind')
      .lean()
      .exec();

    if (!current) {
      throw ApiError.notFound('Incident not found');
    }

    const isAdmin = actor.role === USER_ROLES.ADMIN;
    const assignedTo = current.assignedTo ?? null;

    if (!isAdmin && assignedTo?.toString() !== actor.id) {
      throw ApiError.forbidden('Only the assigned responder or an admin can update this incident');
    }

    if (!INCIDENT_STATUS_TRANSITIONS[current.status].includes(input.status)) {
      throw new ApiError(
        409,
        `Invalid status transition: ${current.status} -> ${input.status}`,
        'CONFLICT',
      );
    }

    if (current.status === INCIDENT_STATUS.RESOLVED && !isAdmin) {
      throw ApiError.forbidden('Only admins can reopen resolved incidents');
    }

    if (input.status === INCIDENT_STATUS.IN_PROGRESS && !assignedTo) {
      throw new ApiError(409, 'Incident must be assigned before work can start', 'CONFLICT');
    }

    const resolving = input.status === INCIDENT_STATUS.RESOLVED;
    const hasResolutionPhoto = (current.attachments ?? []).some(
      (a) => kindOf(a) === ATTACHMENT_KIND.RESOLUTION,
    );
    if (resolving && !hasResolutionPhoto) {
      throw new ApiError(
        409,
        'Add a photo of the finished work before marking this incident resolved',
        'CONFLICT',
      );
    }

    // Optimistic concurrency: only apply if status and assignee are unchanged since the read
    // (and, when resolving, the resolution photo is still there)
    const doc = await Incident.findOneAndUpdate(
      {
        _id: id,
        status: current.status,
        assignedTo,
        ...(resolving && { 'attachments.kind': ATTACHMENT_KIND.RESOLUTION }),
      },
      {
        $set: { status: input.status },
        $push: {
          history: {
            action: INCIDENT_HISTORY_ACTION.STATUS_CHANGED,
            actor: new Types.ObjectId(actor.id),
            fromStatus: current.status,
            toStatus: input.status,
            at: new Date(),
          },
        },
      },
      { returnDocument: 'after', runValidators: true },
    )
      .lean()
      .exec();

    if (!doc) {
      throw new ApiError(
        409,
        'Incident was modified by another request. Reload and retry.',
        'CONFLICT',
      );
    }

    const detail = await toIncidentDetailResponseDto(doc, actor.id);
    incidentEvents.updated(detail);
    incidentEvents.progress(detail, INCIDENT_HISTORY_ACTION.STATUS_CHANGED, actor.id);
    return detail;
  }

  /**
   * Verifies or dismisses a report, or returns it to unverified
   *
   * @param id - Incident ID
   * @param input - Validated payload containing the new verification value
   * @param actorId - ID of the responder or admin making the decision
   * @returns Updated IncidentDetailResponseDto (unchanged if it already had that value)
   * @throws ApiError 404 if incident does not exist
   */
  public async updateIncidentVerification(
    id: string,
    input: UpdateIncidentVerificationDto,
    actorId: string,
  ): Promise<IncidentDetailResponseDto> {
    const doc = await Incident.findOneAndUpdate(
      { _id: id, verification: { $ne: input.verification } },
      {
        $set: { verification: input.verification },
        $push: {
          history: {
            action: INCIDENT_HISTORY_ACTION.VERIFICATION_CHANGED,
            actor: new Types.ObjectId(actorId),
            verification: input.verification,
            at: new Date(),
          },
        },
      },
      { returnDocument: 'after', runValidators: true },
    )
      .lean()
      .exec();

    if (!doc) {
      // Missing (404) or already set: nothing to record or announce
      return this.getIncidentById(id, actorId);
    }

    const detail = await toIncidentDetailResponseDto(doc, actorId);
    incidentEvents.updated(detail);
    incidentEvents.progress(detail, INCIDENT_HISTORY_ACTION.VERIFICATION_CHANGED, actorId);
    return detail;
  }

  /**
   * Edits incident fields. Admins may change everything; the reporter may change the report
   * (not severity) while it is open; the assigned responder may triage severity and category.
   * A reporter's edit returns a verified or dismissed report to unverified.
   *
   * @param id - Incident ID
   * @param input - Validated, non-empty set of fields
   * @param actor - Authenticated user identity performing the change
   * @returns Updated IncidentDetailResponseDto
   * @throws ApiError 403 if the actor may not change one of the fields
   * @throws ApiError 404 if incident does not exist
   * @throws ApiError 409 on concurrent modification
   */
  public async updateIncident(
    id: string,
    input: UpdateIncidentInput,
    actor: Actor,
  ): Promise<IncidentDetailResponseDto> {
    const current = await Incident.findById(id).select('-history -attachments').lean().exec();

    if (!current) {
      throw ApiError.notFound('Incident not found');
    }

    const isAdmin = actor.role === USER_ROLES.ADMIN;
    const isReporter = current.createdBy.toString() === actor.id;
    const isAssignee =
      actor.role === USER_ROLES.RESPONDER && current.assignedTo?.toString() === actor.id;
    const allowed = new Set(
      isAdmin
        ? [...REPORTER_FIELDS, ...TRIAGE_FIELDS]
        : [
            ...(isReporter && current.status === INCIDENT_STATUS.OPEN ? REPORTER_FIELDS : []),
            ...(isAssignee ? TRIAGE_FIELDS : []),
          ],
    );
    const denied = Object.keys(input).filter((field) => !allowed.has(field));

    if (denied.length > 0) {
      throw ApiError.forbidden(
        isReporter && !isAssignee && current.status !== INCIDENT_STATUS.OPEN
          ? 'Reports can only be edited while the incident is open'
          : `You cannot change: ${denied.join(', ')}`,
      );
    }

    // Only record fields whose value actually changes; an empty address clears it
    const before = current as unknown as Record<string, unknown>;
    const changes: Record<string, unknown> = {};
    for (const [field, value] of Object.entries(input)) {
      const next = field === 'address' ? value || null : value;
      if (next !== (before[field] ?? null)) changes[field] = next;
    }

    if (Object.keys(changes).length === 0) {
      return this.getIncidentById(id, actor.id);
    }

    // Staff checked the old text: an edited report has to be checked again
    if (!isAdmin && !isAssignee && current.verification !== INCIDENT_VERIFICATION.UNVERIFIED) {
      changes['verification'] = INCIDENT_VERIFICATION.UNVERIFIED;
    }
    const fields = Object.keys(changes);

    if ('latitude' in changes || 'longitude' in changes) {
      changes['location'] = {
        type: 'Point',
        coordinates: [
          changes['longitude'] ?? current.longitude,
          changes['latitude'] ?? current.latitude,
        ],
      };
    }

    // Optimistic concurrency: the permission check above relied on status and assignee
    const doc = await Incident.findOneAndUpdate(
      { _id: id, status: current.status, assignedTo: current.assignedTo ?? null },
      {
        $set: changes,
        $push: {
          history: {
            action: INCIDENT_HISTORY_ACTION.UPDATED,
            actor: new Types.ObjectId(actor.id),
            fields,
            at: new Date(),
          },
        },
      },
      { returnDocument: 'after', runValidators: true },
    )
      .lean()
      .exec();

    if (!doc) {
      throw new ApiError(
        409,
        'Incident was modified by another request. Reload and retry.',
        'CONFLICT',
      );
    }

    const detail = await toIncidentDetailResponseDto(doc, actor.id);
    incidentEvents.updated(detail);
    return detail;
  }

  /**
   * Permanently deletes an incident and its photos (admin moderation)
   *
   * @param id - Incident ID
   * @throws ApiError 404 if incident does not exist
   */
  public async deleteIncident(id: string): Promise<void> {
    const doc = await Incident.findByIdAndDelete(id).select('attachments').lean().exec();

    if (!doc) {
      throw ApiError.notFound('Incident not found');
    }

    await Promise.all(
      (doc.attachments ?? []).map((a) => fs.rm(attachmentFile(a), { force: true })),
    );
    incidentEvents.deleted(id);
  }

  /**
   * Stores a photo for an incident. Report photos (the problem as found) come from the
   * reporter, the assigned responder or an admin; resolution photos (the finished work) from
   * the assigned responder or an admin while the incident is unresolved. At most
   * MAX_ATTACHMENTS of each kind.
   *
   * @param id - Incident ID
   * @param file - Raw request body
   * @param actor - Authenticated user identity uploading the photo
   * @param kind - What the photo shows
   * @returns Updated IncidentDetailResponseDto
   * @throws ApiError 403 if the actor may not add this kind of photo to this incident
   * @throws ApiError 404 if incident does not exist
   * @throws ApiError 409 if the incident already has the maximum number of photos of this kind,
   *   or a resolution photo is added to a resolved incident
   * @throws ApiError 415 if the body is not a JPEG, PNG or WebP image
   */
  public async addAttachment(
    id: string,
    file: Buffer,
    actor: Actor,
    kind: AttachmentKind = ATTACHMENT_KIND.REPORT,
  ): Promise<IncidentDetailResponseDto> {
    const contentType = detectImageType(file);

    if (!contentType) {
      throw new ApiError(
        415,
        'Only JPEG, PNG or WebP images can be attached',
        'UNSUPPORTED_MEDIA_TYPE',
      );
    }

    const current = await Incident.findById(id)
      .select('createdBy assignedTo status attachments')
      .lean()
      .exec();

    if (!current) {
      throw ApiError.notFound('Incident not found');
    }

    const isAdmin = actor.role === USER_ROLES.ADMIN;
    const isAssignee = current.assignedTo?.toString() === actor.id;
    const resolutionPhoto = kind === ATTACHMENT_KIND.RESOLUTION;

    if (resolutionPhoto && !isAdmin && !isAssignee) {
      throw ApiError.forbidden(
        'Only the assigned responder or an admin can add photos of the finished work',
      );
    }
    if (!resolutionPhoto && !isAdmin && !isAssignee && current.createdBy.toString() !== actor.id) {
      throw ApiError.forbidden(
        'Only the reporter, the assigned responder or an admin can add photos',
      );
    }

    const resolvedAlready = new ApiError(
      409,
      'This incident is resolved; reopen it to add photos of new work',
      'CONFLICT',
    );
    if (resolutionPhoto && current.status === INCIDENT_STATUS.RESOLVED) {
      throw resolvedAlready;
    }

    const limitReached = new ApiError(
      409,
      resolutionPhoto
        ? `An incident can have at most ${MAX_ATTACHMENTS} photos of the finished work`
        : `An incident can have at most ${MAX_ATTACHMENTS} report photos`,
      'CONFLICT',
    );
    // Incidents stored before photos existed have no attachments field (lean skips defaults)
    const sameKind = (current.attachments ?? []).filter((a) => kindOf(a) === kind).length;
    if (sameKind >= MAX_ATTACHMENTS) {
      throw limitReached;
    }

    const attachment: IIncidentAttachment = {
      id: randomUUID(),
      kind,
      contentType,
      size: file.length,
      uploadedBy: new Types.ObjectId(actor.id),
      uploadedAt: new Date(),
    };
    const filePath = attachmentFile(attachment);
    await fs.mkdir(config.uploadsDir, { recursive: true });
    await fs.writeFile(filePath, file, { flag: 'wx' });

    // Counting this kind in the filter keeps concurrent uploads within the limit
    const countOfKind = {
      $size: {
        $filter: {
          input: { $ifNull: ['$attachments', []] },
          cond: { $eq: [{ $ifNull: ['$$this.kind', ATTACHMENT_KIND.REPORT] }, kind] },
        },
      },
    };
    let doc: IncidentRecord | null = null;
    try {
      doc = await Incident.findOneAndUpdate(
        {
          _id: id,
          $expr: { $lt: [countOfKind, MAX_ATTACHMENTS] },
          ...(resolutionPhoto && { status: { $ne: INCIDENT_STATUS.RESOLVED } }),
        },
        { $push: { attachments: attachment } },
        { returnDocument: 'after', runValidators: true },
      )
        .lean()
        .exec();
    } finally {
      // No orphaned files when the update fails or matches nothing
      if (!doc) await fs.rm(filePath, { force: true });
    }

    if (!doc) {
      const now = await Incident.findById(id).select('status').lean().exec();
      if (!now) {
        throw ApiError.notFound('Incident not found');
      }
      throw resolutionPhoto && now.status === INCIDENT_STATUS.RESOLVED
        ? resolvedAlready
        : limitReached;
    }

    const detail = await toIncidentDetailResponseDto(doc, actor.id);
    incidentEvents.updated(detail);
    return detail;
  }

  /**
   * Locates a stored photo (any authenticated user may view incident photos)
   *
   * @param id - Incident ID
   * @param attachmentId - Attachment UUID
   * @returns Absolute file path and content type
   * @throws ApiError 404 if the incident or photo does not exist
   */
  public async getAttachment(
    id: string,
    attachmentId: string,
  ): Promise<{ filePath: string; contentType: AttachmentType }> {
    const { attachment } = await this.findAttachment(id, attachmentId);
    return { filePath: attachmentFile(attachment), contentType: attachment.contentType };
  }

  /**
   * Removes a photo (its uploader or an admin). Photos of the finished work stay while the
   * incident is resolved: they are the evidence for the resolution.
   *
   * @param id - Incident ID
   * @param attachmentId - Attachment UUID
   * @param actor - Authenticated user identity removing the photo
   * @returns Updated IncidentDetailResponseDto
   * @throws ApiError 403 if the actor is neither the uploader nor an admin
   * @throws ApiError 404 if the incident or photo does not exist
   * @throws ApiError 409 if the photo shows the finished work of a resolved incident
   */
  public async deleteAttachment(
    id: string,
    attachmentId: string,
    actor: Actor,
  ): Promise<IncidentDetailResponseDto> {
    const { attachment, status } = await this.findAttachment(id, attachmentId);

    if (actor.role !== USER_ROLES.ADMIN && attachment.uploadedBy.toString() !== actor.id) {
      throw ApiError.forbidden('Only the uploader or an admin can remove this photo');
    }

    const evidence = kindOf(attachment) === ATTACHMENT_KIND.RESOLUTION;
    const keepsEvidence = new ApiError(
      409,
      'Photos of the finished work stay while the incident is resolved; reopen it first',
      'CONFLICT',
    );
    if (evidence && status === INCIDENT_STATUS.RESOLVED) {
      throw keepsEvidence;
    }

    const doc = await Incident.findOneAndUpdate(
      { _id: id, ...(evidence && { status: { $ne: INCIDENT_STATUS.RESOLVED } }) },
      { $pull: { attachments: { id: attachmentId } } },
      { returnDocument: 'after' },
    )
      .lean()
      .exec();

    if (!doc) {
      if (!(await Incident.exists({ _id: id }))) {
        throw ApiError.notFound('Incident not found');
      }
      throw keepsEvidence;
    }

    await fs.rm(attachmentFile(attachment), { force: true });
    const detail = await toIncidentDetailResponseDto(doc, actor.id);
    incidentEvents.updated(detail);
    return detail;
  }

  /**
   * Backs a report ("me too"). Repeating it changes nothing.
   *
   * @param id - Incident ID
   * @param userId - The supporting user
   * @returns The incident's support count and the user's support
   * @throws ApiError 400 if the user reported the incident
   * @throws ApiError 404 if incident does not exist
   * @throws ApiError 409 if the incident is resolved
   */
  public async supportIncident(id: string, userId: string): Promise<IncidentSupportResponseDto> {
    const user = new Types.ObjectId(userId);

    // Supporting is not an edit of the report, so it leaves updatedAt alone
    const doc = await Incident.findOneAndUpdate(
      {
        _id: id,
        createdBy: { $ne: user },
        status: { $ne: INCIDENT_STATUS.RESOLVED },
        supporters: { $ne: user },
      },
      { $push: { supporters: user }, $inc: { supportCount: 1 } },
      {
        returnDocument: 'after',
        timestamps: false,
        projection: '-history -attachments -supporters',
      },
    )
      .lean()
      .exec();

    if (doc) {
      incidentEvents.updated(toIncidentResponseDto(doc, true));
      return { id, supportCount: doc.supportCount ?? 0, supportedByMe: true };
    }

    const current = await Incident.findOne({ _id: id, supporters: user })
      .select('supportCount')
      .lean()
      .exec();
    if (current) {
      // Already supported: nothing to do
      return { id, supportCount: current.supportCount ?? 0, supportedByMe: true };
    }

    const incident = await Incident.findById(id).select('createdBy status').lean().exec();
    if (!incident) {
      throw ApiError.notFound('Incident not found');
    }
    if (incident.createdBy.toString() === userId) {
      throw ApiError.badRequest('You reported this incident, so it already counts you');
    }
    throw new ApiError(409, 'Resolved incidents cannot be supported', 'CONFLICT');
  }

  /**
   * Withdraws a user's support. Withdrawing support the user never gave changes nothing.
   *
   * @param id - Incident ID
   * @param userId - The user withdrawing support
   * @returns The incident's support count and the user's support
   * @throws ApiError 404 if incident does not exist
   */
  public async withdrawSupport(id: string, userId: string): Promise<IncidentSupportResponseDto> {
    const user = new Types.ObjectId(userId);

    const doc = await Incident.findOneAndUpdate(
      { _id: id, supporters: user },
      { $pull: { supporters: user }, $inc: { supportCount: -1 } },
      {
        returnDocument: 'after',
        timestamps: false,
        projection: '-history -attachments -supporters',
      },
    )
      .lean()
      .exec();

    if (doc) {
      incidentEvents.updated(toIncidentResponseDto(doc, false));
      return { id, supportCount: doc.supportCount ?? 0, supportedByMe: false };
    }

    const current = await Incident.findById(id).select('supportCount').lean().exec();
    if (!current) {
      throw ApiError.notFound('Incident not found');
    }
    return { id, supportCount: current.supportCount ?? 0, supportedByMe: false };
  }

  private async findAttachment(
    id: string,
    attachmentId: string,
  ): Promise<{ attachment: IIncidentAttachment; status: IncidentStatus }> {
    const doc = await Incident.findOne(
      { _id: id, 'attachments.id': attachmentId },
      { 'attachments.$': 1, status: 1 },
    )
      .lean()
      .exec();
    const attachment = doc?.attachments[0];

    if (!doc || !attachment) {
      throw ApiError.notFound('Attachment not found');
    }
    return { attachment, status: doc.status };
  }
}

export const incidentService = new IncidentService();
