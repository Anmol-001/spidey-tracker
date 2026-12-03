import { isAxiosError } from 'axios';
import type { ApiResponse } from '../types/api.types';

/**
 * Extracts a human-readable message from an API or network error.
 * For validation failures (400), returns the first field-level message.
 */
export function getApiErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (!isAxiosError<ApiResponse>(error)) return fallback;
  if (!error.response) return 'Cannot reach the server. Check your connection and try again.';

  const body = error.response.data;
  const details = body?.error?.details;

  if (Array.isArray(details)) {
    const first: unknown = details[0];
    if (
      first &&
      typeof first === 'object' &&
      'message' in first &&
      typeof first.message === 'string'
    ) {
      return first.message;
    }
  }

  return body?.message || fallback;
}
