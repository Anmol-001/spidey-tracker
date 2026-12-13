import { performance } from 'perf_hooks';
import mongoose from 'mongoose';
import {
  socketManager,
  ADMIN_ROOM,
  AUTHENTICATED_ROOM,
} from '../../shared/socket/socket.server.js';
import { SystemMetrics } from './health.types.js';

/** Socket.IO event carrying SystemMetrics (see .ai/backend/SOCKET_EVENTS.md) */
export const SYSTEM_METRICS_EVENT = 'system:metrics';

const INTERVAL_MS = 3000;

let lastLoop = performance.eventLoopUtilization();

/** Round-trip time of a database ping, or null when the database does not answer */
async function pingDatabase(): Promise<number | null> {
  // The driver would otherwise wait for a server to appear before failing
  if (mongoose.connection.readyState !== mongoose.ConnectionStates.connected) return null;
  const startedAt = performance.now();
  try {
    await mongoose.connection.db?.admin().ping();
    return Math.round((performance.now() - startedAt) * 10) / 10;
  } catch {
    return null;
  }
}

export async function collectMetrics(): Promise<SystemMetrics> {
  const loop = performance.eventLoopUtilization();
  const eventLoopUtilization = performance.eventLoopUtilization(loop, lastLoop).utilization;
  lastLoop = loop;
  const memory = process.memoryUsage();
  const databaseLatencyMs = await pingDatabase();

  return {
    at: new Date().toISOString(),
    status: databaseLatencyMs === null ? 'degraded' : 'ok',
    uptime: Math.floor(process.uptime()),
    databaseLatencyMs,
    memoryRssBytes: memory.rss,
    heapUsedBytes: memory.heapUsed,
    eventLoopUtilization,
    liveConnections: socketManager.roomSize(AUTHENTICATED_ROOM),
  };
}

/** Sends one reading to the connected admins; does nothing when there are none */
export async function publishMetrics(): Promise<void> {
  if (socketManager.roomSize(ADMIN_ROOM) === 0) return;
  socketManager.emitToRoom(ADMIN_ROOM, SYSTEM_METRICS_EVENT, await collectMetrics());
}

/** Streams readings for the life of the process. Each waits for the last, so none pile up. */
export function startTelemetry(): void {
  setTimeout(() => void publishMetrics().finally(startTelemetry), INTERVAL_MS).unref();
}
