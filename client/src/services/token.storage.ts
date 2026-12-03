/**
 * Access token store with change subscription (consumed via useSyncExternalStore).
 *
 * shortcut: token lives in sessionStorage (readable by XSS, lost when the tab closes);
 * move to an httpOnly refresh-token cookie once the backend issues refresh tokens.
 */
const STORAGE_KEY = 'spidey.accessToken';
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

export const tokenStorage = {
  get(): string | null {
    return sessionStorage.getItem(STORAGE_KEY);
  },

  set(token: string): void {
    sessionStorage.setItem(STORAGE_KEY, token);
    notify();
  },

  clear(): void {
    if (sessionStorage.getItem(STORAGE_KEY) === null) return;
    sessionStorage.removeItem(STORAGE_KEY);
    notify();
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
