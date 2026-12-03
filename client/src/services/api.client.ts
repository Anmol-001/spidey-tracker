import axios, { AxiosInstance, AxiosResponse, AxiosError } from 'axios';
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

// Attach the Bearer access token to every request when signed in
apiClient.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor for centralized error handling
apiClient.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error: AxiosError) => {
    // An authenticated request rejected with 401 means the token expired or the account was deactivated
    if (error.response?.status === 401 && error.config?.headers?.Authorization) {
      tokenStorage.clear();
    }
    console.error('API Client Error:', error.response?.data || error.message);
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
