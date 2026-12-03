import axios, { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Reply = { status: number; data?: unknown } | 'network-error';

/** Fake transport: answers each request from `reply`, rejecting non-2xx like axios does */
function fakeAdapter(reply: (config: InternalAxiosRequestConfig) => Reply): AxiosAdapter {
  return async (config) => {
    await new Promise((resolve) => setTimeout(resolve, 5));
    const r = reply(config);
    if (r === 'network-error') throw new AxiosError('Network Error', 'ERR_NETWORK', config);
    const response = { data: r.data, status: r.status, statusText: '', headers: {}, config };
    if (r.status >= 400) {
      throw new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, null, response);
    }
    return response;
  };
}

const refreshOk = { status: 200, data: { success: true, data: { accessToken: 'fresh' } } };

/** Fresh module state per test (the session store and the in-flight refresh are module-level) */
async function load() {
  vi.resetModules();
  const client = await import('./api.client');
  const { tokenStorage } = await import('./token.storage');
  return { ...client, tokenStorage };
}

describe('API client session renewal', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('renews an expired token once for concurrent 401s and replays every request', async () => {
    const { apiClient, tokenStorage } = await load();
    tokenStorage.set('expired');
    let refreshes = 0;
    axios.defaults.adapter = fakeAdapter(() => (refreshes++, refreshOk));
    apiClient.defaults.adapter = fakeAdapter((config) =>
      config.headers.Authorization === 'Bearer fresh'
        ? { status: 200, data: 'ok' }
        : { status: 401 },
    );

    const results = await Promise.all([apiClient.get('/a'), apiClient.get('/b')]);

    expect(results.map((r) => r.data)).toEqual(['ok', 'ok']);
    expect(refreshes).toBe(1);
    expect(tokenStorage.get()).toBe('fresh');
  });

  it('signs out when the server rejects the refresh cookie', async () => {
    const { apiClient, tokenStorage } = await load();
    tokenStorage.set('expired');
    axios.defaults.adapter = fakeAdapter(() => ({ status: 401 }));
    apiClient.defaults.adapter = fakeAdapter(() => ({ status: 401 }));

    await expect(apiClient.get('/a')).rejects.toMatchObject({ response: { status: 401 } });
    expect(tokenStorage.getSnapshot()).toEqual({ token: null, state: 'ready' });
  });

  it('keeps the session when the refresh fails for network reasons', async () => {
    const { apiClient, tokenStorage } = await load();
    tokenStorage.set('expired');
    axios.defaults.adapter = fakeAdapter(() => 'network-error');
    apiClient.defaults.adapter = fakeAdapter(() => ({ status: 401 }));

    await expect(apiClient.get('/a')).rejects.toMatchObject({ response: { status: 401 } });
    expect(tokenStorage.getSnapshot()).toEqual({ token: 'expired', state: 'ready' });
  });

  it('reports an unreachable server during the initial restore, and recovers on retry', async () => {
    const { refreshSession, tokenStorage } = await load();
    expect(tokenStorage.getSnapshot().state).toBe('restoring');

    axios.defaults.adapter = fakeAdapter(() => 'network-error');
    await expect(refreshSession()).rejects.toThrow('Network Error');
    expect(tokenStorage.getSnapshot()).toEqual({ token: null, state: 'unavailable' });

    axios.defaults.adapter = fakeAdapter(() => refreshOk);
    await expect(refreshSession()).resolves.toBe('fresh');
    expect(tokenStorage.getSnapshot()).toEqual({ token: 'fresh', state: 'ready' });
  });
});
