import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { socketClient } from '../../../services/socket.client';
import { refreshSession } from '../../../services/api.client';
import { tokenStorage } from '../../../services/token.storage';
import type { Incident, IncidentStatus, IncidentVerification } from '../incident.types';
import { INCIDENTS_QUERY_KEY } from './useIncidents';

/** Something the signed-in user should hear about an incident */
export interface IncidentNotice {
  text: string;
  incident: Incident;
}

/** incident:progress, sent to the reporter */
interface IncidentProgress {
  action: 'assigned' | 'status_changed' | 'verification_changed';
  incident: Incident;
}

const PROGRESS_TEXT: Record<'assigned' | IncidentStatus | IncidentVerification, string> = {
  assigned: 'A field officer was assigned to your report:',
  in_progress: 'Work started on your report:',
  resolved: 'Your report was resolved:',
  open: 'Your report was reopened:',
  verified: 'Your report was verified:',
  dismissed: 'Your report was dismissed:',
  unverified: 'Your report is waiting to be verified again:',
};

function progressText({ action, incident }: IncidentProgress): string {
  if (action === 'assigned') return PROGRESS_TEXT.assigned;
  return PROGRESS_TEXT[action === 'status_changed' ? incident.status : incident.verification];
}

/**
 * Keeps incident queries fresh from server events while signed in.
 * `onNotice` fires when the current user is assigned an incident, and when one they
 * reported is assigned, verified or changes status.
 */
export function useIncidentRealtime(onNotice: (notice: IncidentNotice) => void): void {
  const token = useSyncExternalStore(tokenStorage.subscribe, tokenStorage.get);
  const queryClient = useQueryClient();
  const onNoticeRef = useRef(onNotice);
  onNoticeRef.current = onNotice;

  useEffect(() => {
    if (!token) return;

    const socket = socketClient.connect(token);
    const refresh = (incident: Pick<Incident, 'id'>) => {
      void queryClient.invalidateQueries({ queryKey: [...INCIDENTS_QUERY_KEY, 'list'] });
      void queryClient.invalidateQueries({ queryKey: [...INCIDENTS_QUERY_KEY, 'stats'] });
      void queryClient.invalidateQueries({
        queryKey: [...INCIDENTS_QUERY_KEY, 'detail', incident.id],
      });
    };
    const assigned = (incident: Incident) =>
      onNoticeRef.current({ text: 'You were assigned a new issue:', incident });
    // incident:updated, sent alongside, refreshes the queries
    const progress = (event: IncidentProgress) =>
      onNoticeRef.current({ text: progressText(event), incident: event.incident });

    // The server cuts sockets when their access token expires (or the user is deactivated)
    // and rejects reconnects with a stale token. Renewing the token reconnects through this
    // effect; a rejected renewal signs the user out.
    const renewSession = () => void refreshSession().catch(() => undefined);
    const onDisconnect = (reason: string) => {
      if (reason === 'io server disconnect') renewSession();
    };
    const onConnectError = (error: Error) => {
      if (error.message === 'Unauthorized') renewSession();
    };

    socket.on('incident:created', refresh);
    socket.on('incident:updated', refresh);
    socket.on('incident:deleted', refresh);
    socket.on('incident:assigned', assigned);
    socket.on('incident:progress', progress);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);

    return () => {
      socket.off('incident:created', refresh);
      socket.off('incident:updated', refresh);
      socket.off('incident:deleted', refresh);
      socket.off('incident:assigned', assigned);
      socket.off('incident:progress', progress);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socketClient.disconnect();
    };
  }, [token, queryClient]);
}
