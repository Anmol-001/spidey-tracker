import React, { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { Select } from '../../../components/ui/Select';
import { Alert } from '../../../components/ui/Alert';
import { getApiErrorMessage } from '../../../utils/apiError';
import type { AuthUser } from '../../auth/auth.types';
import { canAssignIncident, getAvailableStatusActions } from '../incident.permissions';
import type { IncidentDetail, IncidentStatus } from '../incident.types';
import {
  useActiveResponders,
  useAssignIncident,
  useUpdateIncidentStatus,
} from '../hooks/useIncidents';

const ACTION_LABELS: Record<IncidentStatus, string> = {
  in_progress: 'Start work',
  resolved: 'Mark resolved',
  open: 'Reopen',
};

export interface IncidentActionsProps {
  incident: IncidentDetail;
  user: AuthUser;
}

/**
 * Lifecycle controls for admins and the assigned responder; renders nothing for others.
 */
export const IncidentActions: React.FC<IncidentActionsProps> = ({ incident, user }) => {
  const statusActions = getAvailableStatusActions(incident, user);
  const canAssign = canAssignIncident(incident, user);

  const updateStatus = useUpdateIncidentStatus(incident.id);
  const assign = useAssignIncident(incident.id);
  const responders = useActiveResponders(canAssign);
  const [responderId, setResponderId] = useState('');

  if (statusActions.length === 0 && !canAssign) return null;

  const error = updateStatus.error ?? assign.error;
  const waitingForAssignee = incident.status === 'open' && !incident.assignedTo;

  return (
    <section aria-labelledby="actions-heading" className="space-y-3">
      <h2 id="actions-heading" className="font-heading font-semibold text-white">
        Actions
      </h2>
      {error && <Alert>{getApiErrorMessage(error)}</Alert>}

      {statusActions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {statusActions.map((status) => (
            <Button
              key={status}
              size="sm"
              variant={status === 'open' ? 'secondary' : 'primary'}
              isLoading={updateStatus.isPending}
              onClick={() => {
                assign.reset();
                updateStatus.mutate(status);
              }}
            >
              {ACTION_LABELS[status]}
            </Button>
          ))}
        </div>
      )}

      {canAssign && (
        <form
          className="flex flex-col sm:flex-row gap-2 sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            updateStatus.reset();
            assign.mutate(responderId, { onSuccess: () => setResponderId('') });
          }}
        >
          <div className="flex-1">
            <Select
              label={incident.assignedTo ? 'Reassign to' : 'Assign to'}
              value={responderId}
              onChange={(e) => setResponderId(e.target.value)}
              disabled={responders.isLoading}
            >
              <option value="">
                {responders.isLoading ? 'Loading responders…' : 'Choose a responder'}
              </option>
              {responders.data
                ?.filter((r) => r.id !== incident.assignedTo)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.username}
                  </option>
                ))}
            </Select>
          </div>
          <Button type="submit" disabled={!responderId} isLoading={assign.isPending}>
            Assign
          </Button>
        </form>
      )}

      {canAssign && responders.data?.length === 0 && (
        <Alert variant="info">No active responders yet. Grant the role from user management.</Alert>
      )}
      {waitingForAssignee && statusActions.length === 0 && (
        <p className="text-xs text-slate-500">Assign a responder before work can start.</p>
      )}
    </section>
  );
};
