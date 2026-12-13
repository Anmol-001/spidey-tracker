import axios, {
  AxiosInstance,
  AxiosResponse,
  AxiosError,
  InternalAxiosRequestConfig,
  isAxiosError,
} from 'axios';
import { tokenStorage } from './token.storage';
import type { ApiResponse } from '../types/api.types';

const baseURL = import.meta.env.VITE_API_BASE_URL || '';

export const apiClient: AxiosInstance = axios.create({
  baseURL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

let pendingRefresh: Promise<string | null> | null = null;

/**
 * Exchanges the httpOnly refresh cookie for a new access token; concurrent callers share one request.
 * Resolves null and signs out locally when the server rejects the session (401).
 * Rejects on network or server errors, so a short outage does not sign anyone out.
 */
export function refreshSession(): Promise<string | null> {
  if (pendingRefresh) return pendingRefresh;

  const restoring = tokenStorage.getSnapshot().state !== 'ready';
  if (restoring) tokenStorage.setState('restoring');

  pendingRefresh = axios
    // Plain axios, not apiClient: this request's own 401 must not trigger another refresh
    .post<ApiResponse<{ accessToken: string }>>(`${baseURL}/api/v1/auth/refresh`, null, {
      withCredentials: true,
      timeout: 10000,
    })
    .then(
      (res) => {
        const token = unwrap(res.data).accessToken;
        tokenStorage.set(token);
        return token;
      },
      (error: unknown) => {
        if (isAxiosError(error) && error.response?.status === 401) {
          tokenStorage.clear();
          return null;
        }
        if (restoring) tokenStorage.setState('unavailable');
        throw error;
      },
    )
    .finally(() => {
      pendingRefresh = null;
    });

  return pendingRefresh;
}

// Attach the Bearer access token to every request when signed in
apiClient.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

type RetriableRequest = InternalAxiosRequestConfig & { _retried?: boolean };

apiClient.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError) => {
    const request = error.config as RetriableRequest | undefined;

    // The access token expired (or the account was deactivated): renew it once, then replay
    if (error.response?.status === 401 && request?.headers?.Authorization && !request._retried) {
      request._retried = true;
      const token = await refreshSession().catch(() => null);
      if (token) {
        request.headers.Authorization = `Bearer ${token}`;
        return apiClient(request);
      }
    }

    // Pages show these errors themselves; the console copy is a development aid only
    if (import.meta.env.DEV) {
      console.error('API Client Error:', error.response?.data || error.message);
    }
    return Promise.reject(error);
  },
);

/**
 * Returns the `data` of a success envelope, failing loudly if the server omitted it.
 */
export function unwrap<T>(response: ApiResponse<T>): T {
  if (response.data === undefined) {
    throw new Error(response.message || 'Malformed API response');
  }
  return response.data;
}
