import type { AuthUser } from '../auth/auth.types';
import type { Incident, IncidentAttachment, IncidentStatus } from './incident.types';

type Actor = Pick<AuthUser, 'id' | 'role'>;
type IncidentState = Pick<Incident, 'status' | 'assignedTo'>;

const isAssignee = (incident: IncidentState, user: Actor) =>
  user.role === 'responder' && incident.assignedTo === user.id;

/**
 * Status changes the user may request, mirroring IncidentService.updateIncidentStatus.
 * The server re-checks everything; this only decides which buttons to show.
 */
export function getAvailableStatusActions(incident: IncidentState, user: Actor): IncidentStatus[] {
  const isAdmin = user.role === 'admin';
  const isAssignee = user.role === 'responder' && incident.assignedTo === user.id;

  if (!isAdmin && !isAssignee) return [];

  switch (incident.status) {
    case 'open':
      return incident.assignedTo ? ['in_progress'] : [];
    case 'in_progress':
      return ['resolved'];
    case 'resolved':
      return isAdmin ? ['open'] : [];
  }
}

/**
 * Admins may (re)assign any incident that is not resolved.
 */
export function canAssignIncident(incident: IncidentState, user: Actor): boolean {
  return user.role === 'admin' && incident.status !== 'resolved';
}

/** Mirrors IncidentService.updateIncident: admins, or the reporter while the incident is open */
export function canEditReport(incident: IncidentState & Pick<Incident, 'createdBy'>, user: Actor) {
  return user.role === 'admin' || (incident.createdBy === user.id && incident.status === 'open');
}

/** Any responder or admin may verify or dismiss a report, assigned to it or not */
export function canVerify(user: Pick<Actor, 'role'>): boolean {
  return user.role !== 'citizen';
}

/** Severity and category triage: admins and the assigned responder */
export function canTriage(incident: IncidentState, user: Actor): boolean {
  return user.role === 'admin' || isAssignee(incident, user);
}

/** Photos: the reporter, the assigned responder or an admin may add them */
export function canAddPhotos(incident: IncidentState & Pick<Incident, 'createdBy'>, user: Actor) {
  return user.role === 'admin' || incident.createdBy === user.id || incident.assignedTo === user.id;
}

/** A photo can be removed by whoever uploaded it, or an admin */
export function canRemovePhoto(attachment: Pick<IncidentAttachment, 'uploadedBy'>, user: Actor) {
  return user.role === 'admin' || attachment.uploadedBy === user.id;
}
