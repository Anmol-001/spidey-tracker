import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, buttonClass } from '../../../components/ui/Button';
import { Select } from '../../../components/ui/Select';
import { Alert } from '../../../components/ui/Alert';
import { getApiErrorMessage } from '../../../utils/apiError';
import type { AuthUser } from '../../auth/auth.types';
import {
  canAssignIncident,
  canEditReport,
  canTriage,
  getAvailableStatusActions,
} from '../incident.permissions';
import {
  CATEGORY_LABELS,
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  SEVERITY_LABELS,
  type IncidentDetail,
  type IncidentStatus,
} from '../incident.types';
import {
  useActiveResponders,
  useAssignIncident,
  useDeleteIncident,
  useUpdateIncident,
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
 * Lifecycle, triage, edit and moderation controls; renders nothing for users with no actions.
 */
export const IncidentActions: React.FC<IncidentActionsProps> = ({ incident, user }) => {
  const navigate = useNavigate();
  const statusActions = getAvailableStatusActions(incident, user);
  const canAssign = canAssignIncident(incident, user);
  const triage = canTriage(incident, user);
  const canEdit = canEditReport(incident, user);
  const isAdmin = user.role === 'admin';

  const updateStatus = useUpdateIncidentStatus(incident.id);
  const assign = useAssignIncident(incident.id);
  const update = useUpdateIncident(incident.id);
  const remove = useDeleteIncident(incident.id);
  const responders = useActiveResponders(canAssign);
  const [responderId, setResponderId] = useState('');

  if (statusActions.length === 0 && !canAssign && !triage && !canEdit && !isAdmin) return null;

  const error = updateStatus.error ?? assign.error ?? update.error ?? remove.error;
  const resetErrors = () => {
    updateStatus.reset();
    assign.reset();
    update.reset();
    remove.reset();
  };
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
                resetErrors();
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
            resetErrors();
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
      {waitingForAssignee && statusActions.length === 0 && canAssign && (
        <p className="text-xs text-slate-500">Assign a responder before work can start.</p>
      )}

      {triage && (
        <div className="grid grid-cols-2 gap-2">
          <Select
            label="Severity"
            value={incident.severity}
            disabled={update.isPending}
            onChange={(e) => {
              resetErrors();
              update.mutate({ severity: e.target.value as IncidentDetail['severity'] });
            }}
          >
            {INCIDENT_SEVERITIES.map((s) => (
              <option key={s} value={s}>
                {SEVERITY_LABELS[s]}
              </option>
            ))}
          </Select>
          <Select
            label="Category"
            value={incident.category}
            disabled={update.isPending}
            onChange={(e) => {
              resetErrors();
              update.mutate({ category: e.target.value as IncidentDetail['category'] });
            }}
          >
            {INCIDENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </Select>
        </div>
      )}

      {(canEdit || isAdmin) && (
        <div className="flex flex-wrap gap-2">
          {canEdit && (
            <Link to={`/incidents/${incident.id}/edit`} className={buttonClass('secondary', 'sm')}>
              Edit report
            </Link>
          )}
          {isAdmin && (
            <Button
              size="sm"
              variant="danger"
              isLoading={remove.isPending}
              onClick={() => {
                if (!window.confirm('Delete this incident and its photos permanently?')) return;
                resetErrors();
                remove.mutate(undefined, {
                  onSuccess: () => navigate('/incidents', { replace: true }),
                });
              }}
            >
              Delete incident
            </Button>
          )}
        </div>
      )}
    </section>
  );
};
