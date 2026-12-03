import mongoose from 'mongoose';
import { HealthStatusData } from './health.types.js';

export interface IHealthService {
  checkHealth: () => Promise<HealthStatusData>;
  checkReadiness: () => Promise<HealthStatusData>;
}

export class HealthService implements IHealthService {
  public async checkHealth(): Promise<HealthStatusData> {
    return {
      status: 'ok',
    };
  }

  /**
   * Readiness: the process is up AND the database connection is usable.
   * Used by container / orchestrator health checks.
   */
  public async checkReadiness(): Promise<HealthStatusData> {
    const connected = mongoose.connection.readyState === mongoose.ConnectionStates.connected;
    return {
      status: connected ? 'ok' : 'error',
      database: connected ? 'connected' : 'disconnected',
    };
  }
}

export const healthService = new HealthService();
