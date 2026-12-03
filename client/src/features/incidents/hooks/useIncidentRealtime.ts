import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { socketClient } from '../../../services/socket.client';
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
    const refresh = (incident: Incident) => {
      void queryClient.invalidateQueries({ queryKey: [...INCIDENTS_QUERY_KEY, 'list'] });
      void queryClient.invalidateQueries({
        queryKey: [...INCIDENTS_QUERY_KEY, 'detail', incident.id],
      });
    };
    const assigned = (incident: Incident) => onAssignedRef.current(incident);

    socket.on('incident:created', refresh);
    socket.on('incident:updated', refresh);
    socket.on('incident:assigned', assigned);

    return () => {
      socket.off('incident:created', refresh);
      socket.off('incident:updated', refresh);
      socket.off('incident:assigned', assigned);
      socketClient.disconnect();
    };
  }, [token, queryClient]);
}
