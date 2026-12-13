import { describe, expect, it } from 'vitest';
import { getSystemState } from './hooks/useHealthStatus';

describe('getSystemState', () => {
  const idle = { isLoading: false, isError: false };

  it('is loading until the first probe answers', () => {
    expect(getSystemState({ data: undefined, isLoading: true, isError: false })).toBe('loading');
  });

  it('is online when the API and its database are ready (200)', () => {
    const data = { success: true, message: 'Server is ready', data: { status: 'ok' as const } };
    expect(getSystemState({ ...idle, data })).toBe('online');
  });

  it('is degraded when the API answers but its database is down (503)', () => {
    const data = {
      success: false,
      message: 'Database unavailable',
      error: { code: 'SERVICE_UNAVAILABLE' },
    };
    expect(getSystemState({ ...idle, data })).toBe('degraded');
  });

  it('is offline when the API does not answer', () => {
    expect(getSystemState({ data: undefined, isLoading: false, isError: true })).toBe('offline');
  });
});
