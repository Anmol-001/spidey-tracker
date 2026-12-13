import { socketManager, AUTHENTICATED_ROOM, userRoom } from '../../shared/socket/socket.server.js';
import { INCIDENT_HISTORY_ACTION } from './incident.constants.js';
import type {
  IncidentDetailResponseDto,
  IncidentResponseDto,
  IncidentSummaryDto,
} from './incident.dto.js';
import type { IncidentHistoryAction } from './incident.types.js';

/**
 * Socket.IO event names (`[domain]:[action]`, see .ai/backend/SOCKET_EVENTS.md)
 */
export const INCIDENT_EVENTS = {
  CREATED: 'incident:created',
  UPDATED: 'incident:updated',
  ASSIGNED: 'incident:assigned',
  DELETED: 'incident:deleted',
  PROGRESS: 'incident:progress',
} as const;

/**
 * Broadcast payloads carry the list fields only: no audit trail or user lookup, and nothing
 * that depends on who is asking (supportedByMe describes the requester, not the recipient)
 */
function toSummary(incident: IncidentResponseDto | IncidentDetailResponseDto): IncidentSummaryDto {
  /* eslint-disable @typescript-eslint/no-unused-vars */
  if (!('history' in incident)) {
    const { supportedByMe, ...summary } = incident;
    return summary;
  }
  const { history, users, attachments, supportedByMe, ...summary } = incident;
  /* eslint-enable @typescript-eslint/no-unused-vars */
  return summary;
}

/**
 * Publishes incident changes after they are persisted.
 * Every authenticated client may read every incident, so changes go to all of them.
 */
export const incidentEvents = {
  created(incident: IncidentResponseDto): void {
    socketManager.emitToRoom(AUTHENTICATED_ROOM, INCIDENT_EVENTS.CREATED, toSummary(incident));
  },

  updated(incident: IncidentResponseDto | IncidentDetailResponseDto): void {
    socketManager.emitToRoom(AUTHENTICATED_ROOM, INCIDENT_EVENTS.UPDATED, toSummary(incident));
  },

  deleted(id: string): void {
    socketManager.emitToRoom(AUTHENTICATED_ROOM, INCIDENT_EVENTS.DELETED, { id });
  },

  /** Personal notification for the responder who just received the incident */
  assigned(incident: IncidentDetailResponseDto, responderId: string): void {
    socketManager.emitToRoom(userRoom(responderId), INCIDENT_EVENTS.ASSIGNED, toSummary(incident));
  },

  /** Personal notification for the reporter when their incident is assigned, verified or changes status */
  progress(
    incident: IncidentDetailResponseDto,
    action: Exclude<IncidentHistoryAction, typeof INCIDENT_HISTORY_ACTION.UPDATED>,
    actorId: string,
  ): void {
    const reporter = incident.createdBy;
    // No notice for their own change, or for an assignment to themselves (incident:assigned covers it)
    if (
      reporter === actorId ||
      (action === INCIDENT_HISTORY_ACTION.ASSIGNED && reporter === incident.assignedTo)
    ) {
      return;
    }
    socketManager.emitToRoom(userRoom(reporter), INCIDENT_EVENTS.PROGRESS, {
      action,
      incident: toSummary(incident),
    });
  },
};
