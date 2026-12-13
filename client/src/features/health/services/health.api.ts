import { apiClient } from '../../../services/api.client';
import { ApiResponse } from '../../../types/api.types';
import { HealthStatusData } from '../../../types/health.types';

/** Readiness probe: 200 when the API and its database are up, 503 when the database is not */
export const HEALTH_ENDPOINT = '/health/ready';

/**
 * Fetches the backend's readiness. A 503 is returned as data (the API answered, its database
 * did not); only a missing or unexpected response rejects.
 */
export async function getHealthStatus(): Promise<ApiResponse<HealthStatusData>> {
  const response = await apiClient.get<ApiResponse<HealthStatusData>>(HEALTH_ENDPOINT, {
    validateStatus: (status) => status === 200 || status === 503,
  });
  return response.data;
}
