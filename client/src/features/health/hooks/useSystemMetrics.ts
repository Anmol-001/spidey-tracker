import { useEffect, useState, useSyncExternalStore } from 'react';
import { socketClient } from '../../../services/socket.client';
import { tokenStorage } from '../../../services/token.storage';
import type { SystemMetrics } from '../../../types/health.types';

/**
 * Latest system reading from the server, or null before the first one and while disconnected
 * (so an outage never shows old numbers as current). Admins only: nobody else is sent any.
 */
export function useSystemMetrics(): SystemMetrics | null {
  const token = useSyncExternalStore(tokenStorage.subscribe, tokenStorage.get);
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);

  useEffect(() => {
    if (!token) return;
    // Shares the connection owned by useIncidentRealtime
    const socket = socketClient.connect(token);
    const clear = () => setMetrics(null);
    socket.on('system:metrics', setMetrics);
    socket.on('disconnect', clear);
    return () => {
      socket.off('system:metrics', setMetrics);
      socket.off('disconnect', clear);
    };
  }, [token]);

  return metrics;
}
