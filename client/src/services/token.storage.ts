/**
 * In-memory access token store (consumed via useSyncExternalStore).
 *
 * The access token is never persisted: page scripts can't reach it after a reload, and
 * the long-lived refresh token is an httpOnly cookie they can't read at all.
 * A reload restores the session with refreshSession() (services/api.client.ts).
 */
export type SessionState =
  /** The initial refresh-cookie check has not finished */
  | 'restoring'
  /** The initial check could not reach the server; retry with refreshSession() */
  | 'unavailable'
  /** Settled: signed in if token is set, signed out otherwise */
  | 'ready';

export interface SessionSnapshot {
  token: string | null;
  state: SessionState;
}

let snapshot: SessionSnapshot = { token: null, state: 'restoring' };
const listeners = new Set<() => void>();

function update(next: SessionSnapshot): void {
  if (next.token === snapshot.token && next.state === snapshot.state) return;
  snapshot = next;
  listeners.forEach((listener) => listener());
}

export const tokenStorage = {
  get(): string | null {
    return snapshot.token;
  },

  /** Stable between changes, as useSyncExternalStore requires */
  getSnapshot(): SessionSnapshot {
    return snapshot;
  },

  set(token: string): void {
    update({ token, state: 'ready' });
  },

  clear(): void {
    update({ token: null, state: 'ready' });
  },

  /** Marks the initial restore as failed (server unreachable) or retrying */
  setState(state: SessionState): void {
    update({ ...snapshot, state });
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
