/**
 * Health check telemetry data contract
 */
export interface HealthStatusData {
  status: 'ok' | 'degraded' | 'error';
  timestamp?: string;
  uptime?: number;
  environment?: string;
  database?: 'connected' | 'disconnected';
}

/**
 * Live process and database reading, streamed to admins over Socket.IO (`system:metrics`)
 */
export interface SystemMetrics {
  at: string;
  /** `degraded` when the database does not answer */
  status: 'ok' | 'degraded';
  /** Seconds since the server process started */
  uptime: number;
  /** Database ping round trip, null when it does not answer */
  databaseLatencyMs: number | null;
  memoryRssBytes: number;
  heapUsedBytes: number;
  /** Share of time the event loop was busy since the previous reading, 0 to 1 */
  eventLoopUtilization: number;
  /** Signed-in Socket.IO connections */
  liveConnections: number;
}
