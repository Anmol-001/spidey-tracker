import { useQuery } from '@tanstack/react-query';
import { getHealthStatus } from '../services/health.api';
import type { ApiResponse } from '../../../types/api.types';
import type { HealthStatusData } from '../../../types/health.types';

export const HEALTH_QUERY_KEY = ['health-status'] as const;

/**
 * Custom hook providing real-time backend operational health telemetry.
 */
export function useHealthStatus() {
  return useQuery({
    queryKey: HEALTH_QUERY_KEY,
    queryFn: getHealthStatus,
    refetchInterval: 10000,
    retry: 2,
    staleTime: 5000,
  });
}

/** online: API and database up; degraded: API up, database down; offline: no answer */
export type SystemState = 'loading' | 'online' | 'degraded' | 'offline';

export function getSystemState(query: {
  data: ApiResponse<HealthStatusData> | undefined;
  isLoading: boolean;
  isError: boolean;
}): SystemState {
  if (query.isLoading) return 'loading';
  if (query.isError || !query.data) return 'offline';
  return query.data.success ? 'online' : 'degraded';
}
