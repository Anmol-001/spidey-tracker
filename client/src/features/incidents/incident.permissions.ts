import type { AuthUser } from '../auth/auth.types';
import type { Incident, IncidentStatus } from './incident.types';

type Actor = Pick<AuthUser, 'id' | 'role'>;
type IncidentState = Pick<Incident, 'status' | 'assignedTo'>;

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
