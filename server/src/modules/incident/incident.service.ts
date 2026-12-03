import { FilterQuery, Types } from 'mongoose';
import { Incident } from './incident.model.js';
import { incidentEvents } from './incident.events.js';
import {
  AssignIncidentDto,
  CreateIncidentDto,
  IncidentDetailResponseDto,
  IncidentResponseDto,
  PaginatedIncidentsResponseDto,
  UpdateIncidentStatusDto,
} from './incident.dto.js';
import {
  INCIDENT_STATUS,
  INCIDENT_SEVERITY,
  INCIDENT_HISTORY_ACTION,
  INCIDENT_STATUS_TRANSITIONS,
} from './incident.constants.js';
import { IIncident, IIncidentDocument } from './incident.types.js';
import { IncidentQueryInput } from './incident.validation.js';
import { User } from '../user/user.model.js';
import { USER_ROLES, UserRole } from '../user/user.types.js';
import { ApiError } from '../../shared/utils/apiError.js';
import { buildPaginationMeta } from '../../shared/utils/pagination.js';

type IncidentRecord = Omit<IIncident, 'history'> & {
  _id: Types.ObjectId;
  history?: IIncident['history'];
};

/**
 * Maps a persisted incident to its sanitized response DTO
 */
function toIncidentResponseDto(doc: IncidentRecord): IncidentResponseDto {
  return {
    id: doc._id.toString(),
    title: doc.title,
    description: doc.description,
    category: doc.category,
    severity: doc.severity,
    status: doc.status,
    latitude: doc.latitude,
    longitude: doc.longitude,
    address: doc.address ?? null,
    createdBy: doc.createdBy.toString(),
    assignedTo: doc.assignedTo ? doc.assignedTo.toString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

/**
 * Maps a persisted incident to its detail DTO, including the audit trail
 */
async function toIncidentDetailResponseDto(
  doc: IncidentRecord,
): Promise<IncidentDetailResponseDto> {
  const base = {
    ...toIncidentResponseDto(doc),
    history: (doc.history ?? []).map((entry) => ({
      action: entry.action,
      actor: entry.actor.toString(),
      fromStatus: entry.fromStatus ?? null,
      toStatus: entry.toStatus ?? null,
      assignee: entry.assignee ? entry.assignee.toString() : null,
      at: entry.at.toISOString(),
    })),
  };

  const ids = new Set<string>([base.createdBy]);
  if (base.assignedTo) ids.add(base.assignedTo);
  for (const entry of base.history) {
    ids.add(entry.actor);
    if (entry.assignee) ids.add(entry.assignee);
  }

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
   * @param query - Validated query parameters containing pagination and filters
   * @returns Paginated incident list with metadata
   */
  public async getIncidents(query: IncidentQueryInput): Promise<PaginatedIncidentsResponseDto> {
    const filter: FilterQuery<IIncidentDocument> = {};

    if (query.status) {
      filter.status = query.status;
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

    const skip = (query.page - 1) * query.limit;

    const [docs, total] = await Promise.all([
      Incident.find(filter)
        .select('-history')
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean()
        .exec(),
      Incident.countDocuments(filter).exec(),
    ]);

    return {
      items: docs.map(toIncidentResponseDto),
      pagination: buildPaginationMeta(query.page, query.limit, total),
    };
  }

  /**
   * Retrieves a single incident report by unique ID
   *
   * @param id - 24-character hexadecimal incident ID
   * @returns Sanitized IncidentDetailResponseDto including audit trail
   * @throws ApiError 404 if incident does not exist
   */
  public async getIncidentById(id: string): Promise<IncidentDetailResponseDto> {
    const doc = await Incident.findById(id).lean().exec();

    if (!doc) {
      throw ApiError.notFound('Incident not found');
    }

    return await toIncidentDetailResponseDto(doc);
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
      { new: true, runValidators: true },
    )
      .lean()
      .exec();

    if (!doc) {
      if (!(await Incident.exists({ _id: id }))) {
        throw ApiError.notFound('Incident not found');
      }
      throw new ApiError(409, 'Resolved incidents cannot be reassigned', 'CONFLICT');
    }

    const detail = await toIncidentDetailResponseDto(doc);
    incidentEvents.updated(detail);
    incidentEvents.assigned(detail, input.responderId);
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
   * @throws ApiError 409 for invalid transitions, unassigned starts, or concurrent modification
   */
  public async updateIncidentStatus(
    id: string,
    input: UpdateIncidentStatusDto,
    actor: { id: string; role: UserRole },
  ): Promise<IncidentDetailResponseDto> {
    const current = await Incident.findById(id).select('status assignedTo').lean().exec();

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

    // Optimistic concurrency: only apply if status and assignee are unchanged since the read
    const doc = await Incident.findOneAndUpdate(
      { _id: id, status: current.status, assignedTo },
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
      { new: true, runValidators: true },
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

    const detail = await toIncidentDetailResponseDto(doc);
    incidentEvents.updated(detail);
    return detail;
  }
}

export const incidentService = new IncidentService();
