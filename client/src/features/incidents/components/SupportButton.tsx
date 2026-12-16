import React from 'react';
import { ThumbsUp } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Alert } from '../../../components/ui/Alert';
import { getApiErrorMessage } from '../../../utils/apiError';
import type { AuthUser } from '../../auth/auth.types';
import { canSupport } from '../incident.permissions';
import type { Incident } from '../incident.types';
import { useIncidentSupport } from '../hooks/useIncidents';

function supportText(incident: Incident, userId: string): string {
  const { supportCount, supportedByMe, createdBy } = incident;
  if (supportCount === 0) {
    return createdBy === userId
      ? 'No one else has backed your report yet.'
      : 'No one has backed this yet.';
  }
  if (supportedByMe) {
    return supportCount === 1
      ? 'You backed this.'
      : `You and ${supportCount - 1} other ${supportCount === 2 ? 'resident' : 'residents'} backed this.`;
  }
  return `${supportCount} ${supportCount === 1 ? 'resident' : 'residents'} backed this.`;
}

/**
 * "Me too": residents affected by the same problem back the report instead of filing a
 * duplicate. The count is shown to everyone; the button to residents who can use it.
 */
export const SupportButton: React.FC<{ incident: Incident; user: AuthUser }> = ({
  incident,
  user,
}) => {
  const support = useIncidentSupport(incident.id);
  const mayToggle = canSupport(incident, user);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {mayToggle && (
          <Button
            variant={incident.supportedByMe ? 'primary' : 'outline'}
            aria-pressed={incident.supportedByMe}
            isLoading={support.isPending}
            onClick={() => support.mutate(!incident.supportedByMe)}
          >
            {!support.isPending && <ThumbsUp className="h-4 w-4" aria-hidden="true" />}
            {incident.supportedByMe ? 'You backed this' : 'Me too'}
          </Button>
        )}
        <p className="max-w-[34rem] text-sm text-ink-muted" aria-live="polite">
          {supportText(incident, user.id)}
          {mayToggle &&
            !incident.supportedByMe &&
            ' Affects you too? Back it to raise its priority.'}
        </p>
      </div>
      {support.isError && <Alert>{getApiErrorMessage(support.error)}</Alert>}
    </div>
  );
};
