import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { socketClient } from '../../../services/socket.client';
import { refreshSession } from '../../../services/api.client';
import { tokenStorage } from '../../../services/token.storage';
import type { Incident } from '../incident.types';
import { INCIDENTS_QUERY_KEY } from './useIncidents';

/**
 * Keeps incident queries fresh from server events while signed in.
 * `onAssigned` fires when the current user is assigned an incident.
 */
export function useIncidentRealtime(onAssigned: (incident: Incident) => void): void {
  const token = useSyncExternalStore(tokenStorage.subscribe, tokenStorage.get);
  const queryClient = useQueryClient();
  const onAssignedRef = useRef(onAssigned);
  onAssignedRef.current = onAssigned;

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
    const assigned = (incident: Incident) => onAssignedRef.current(incident);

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
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);

    return () => {
      socket.off('incident:created', refresh);
      socket.off('incident:updated', refresh);
      socket.off('incident:deleted', refresh);
      socket.off('incident:assigned', assigned);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socketClient.disconnect();
    };
  }, [token, queryClient]);
}
