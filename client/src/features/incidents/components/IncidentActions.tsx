import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, buttonClass } from '../../../components/ui/Button';
import { Select } from '../../../components/ui/Select';
import { Alert } from '../../../components/ui/Alert';
import { getApiErrorMessage } from '../../../utils/apiError';
import { cn } from '../../../utils/cn';
import type { AuthUser } from '../../auth/auth.types';
import {
  canAssignIncident,
  canEditReport,
  canTriage,
  canVerify,
  getAvailableStatusActions,
  hasResolutionPhoto,
} from '../incident.permissions';
import {
  CATEGORY_LABELS,
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_VERIFICATIONS,
  SEVERITY_LABELS,
  type IncidentDetail,
  type IncidentStatus,
  type IncidentVerification,
} from '../incident.types';
import {
  useActiveResponders,
  useAssignIncident,
  useDeleteIncident,
  useUpdateIncident,
  useUpdateIncidentStatus,
  useUpdateIncidentVerification,
} from '../hooks/useIncidents';

const ACTION_LABELS: Record<IncidentStatus, string> = {
  in_progress: 'Start work',
  resolved: 'Mark resolved',
  open: 'Reopen',
};

const VERIFICATION_ACTION_LABELS: Record<IncidentVerification, string> = {
  verified: 'Verify report',
  dismissed: 'Dismiss report',
  unverified: 'Mark unverified',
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
  const verify = canVerify(user);
  const isAdmin = user.role === 'admin';

  const updateStatus = useUpdateIncidentStatus(incident.id);
  const updateVerification = useUpdateIncidentVerification(incident.id);
  const assign = useAssignIncident(incident.id);
  const update = useUpdateIncident(incident.id);
  const remove = useDeleteIncident(incident.id);
  const responders = useActiveResponders(canAssign);
  const [responderId, setResponderId] = useState('');

  // Staff can always verify; the only action a citizen can have is editing their own report
  if (!verify && !canEdit) return null;

  const error =
    updateStatus.error ?? updateVerification.error ?? assign.error ?? update.error ?? remove.error;
  const resetErrors = () => {
    updateStatus.reset();
    updateVerification.reset();
    assign.reset();
    update.reset();
    remove.reset();
  };
  const waitingForAssignee = incident.status === 'open' && !incident.assignedTo;
  const needsProof = !hasResolutionPhoto(incident);

  return (
    <section aria-labelledby="actions-heading" className="space-y-4 rounded-lg bg-mist p-4 sm:p-5">
      <h2 id="actions-heading" className="text-sm font-semibold text-ink">
        {verify ? 'Ward actions' : 'Your report'}
      </h2>
      {error && <Alert>{getApiErrorMessage(error)}</Alert>}

      {statusActions.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {statusActions.map((status) => (
              <Button
                key={status}
                variant={status === 'open' ? 'secondary' : 'primary'}
                isLoading={updateStatus.isPending}
                disabled={status === 'resolved' && needsProof}
                aria-describedby={status === 'resolved' && needsProof ? 'proof-hint' : undefined}
                onClick={() => {
                  resetErrors();
                  updateStatus.mutate(status);
                }}
              >
                {ACTION_LABELS[status]}
              </Button>
            ))}
          </div>
          {statusActions.includes('resolved') && needsProof && (
            <p id="proof-hint" className="text-sm text-ink-muted">
              Add a photo of the finished work under “After the fix” to mark this resolved.
            </p>
          )}
        </div>
      )}

      {verify && (
        <div className="flex flex-wrap gap-2">
          {INCIDENT_VERIFICATIONS.filter((v) => v !== incident.verification).map((v) => (
            <Button
              key={v}
              size="sm"
              variant="secondary"
              isLoading={updateVerification.isPending}
              onClick={() => {
                resetErrors();
                updateVerification.mutate(v);
              }}
            >
              {VERIFICATION_ACTION_LABELS[v]}
            </Button>
          ))}
        </div>
      )}

      {canAssign && (
        <form
          className="flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:items-end"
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
                {responders.isLoading ? 'Loading field officers…' : 'Choose a field officer'}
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
          <Button
            type="submit"
            variant="secondary"
            disabled={!responderId}
            isLoading={assign.isPending}
          >
            Assign
          </Button>
        </form>
      )}

      {canAssign && responders.data?.length === 0 && (
        <Alert variant="info">
          No active field officers yet. Give someone that role on the Users page.
        </Alert>
      )}
      {waitingForAssignee && statusActions.length === 0 && canAssign && (
        <p className="text-sm text-ink-muted">Assign a field officer before work can start.</p>
      )}

      {triage && (
        <div className="grid grid-cols-1 gap-3 border-t border-line pt-4">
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
        <div className={cn('flex flex-wrap gap-2', verify && 'border-t border-line pt-4')}>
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
                if (!window.confirm('Delete this issue and its photos permanently?')) return;
                resetErrors();
                remove.mutate(undefined, {
                  onSuccess: () => navigate('/incidents', { replace: true }),
                });
              }}
            >
              Delete issue
            </Button>
          )}
        </div>
      )}
    </section>
  );
};
