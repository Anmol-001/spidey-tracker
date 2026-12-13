/**
 * System Health Telemetry Interface
 */
export interface HealthStatusData {
  status: 'ok' | 'degraded' | 'error';
  /** Reported by the readiness probe (GET /health/ready) */
  database?: 'connected' | 'disconnected';
  timestamp?: string;
  uptime?: number;
  environment?: string;
}

/** Live server reading streamed to admins (`system:metrics` socket event) */
export interface SystemMetrics {
  at: string;
  /** `degraded` when the database does not answer */
  status: 'ok' | 'degraded';
  /** Seconds since the server process started */
  uptime: number;
  databaseLatencyMs: number | null;
  memoryRssBytes: number;
  heapUsedBytes: number;
  /** Share of time the event loop was busy since the previous reading, 0 to 1 */
  eventLoopUtilization: number;
  liveConnections: number;
}
