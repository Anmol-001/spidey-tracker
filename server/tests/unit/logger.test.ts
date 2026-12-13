import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import { formatMeta, logger } from '../../src/shared/config/logger.js';
import { errorHandler } from '../../src/shared/middleware/errorHandler.js';
import { ApiError } from '../../src/shared/utils/apiError.js';

describe('Logger', () => {
  const originalLevel = process.env['LOG_LEVEL'];
  let info: ReturnType<typeof vi.spyOn>;
  let warn: ReturnType<typeof vi.spyOn>;
  let error: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.env['LOG_LEVEL'] = originalLevel;
    vi.restoreAllMocks();
  });

  it('prints an Error with its message, stack and own fields instead of {}', () => {
    const err = Object.assign(new Error('listen EADDRINUSE'), { code: 'EADDRINUSE' });
    const out = formatMeta(err);

    expect(out).toContain('Error: listen EADDRINUSE');
    expect(out).toContain('at '); // stack frames
    expect(out).toContain('"code":"EADDRINUSE"');
  });

  it('truncates very large error fields', () => {
    const err = Object.assign(new Error('selection failed'), { reason: 'x'.repeat(5000) });
    const out = formatMeta(err);

    expect(out).toContain('… (truncated)');
    expect(out.length).toBeLessThan((err.stack ?? '').length + 1100);
  });

  it('does not throw on circular data', () => {
    const meta: Record<string, unknown> = { a: 1 };
    meta['self'] = meta;

    expect(formatMeta(meta)).toBe('{"a":1,"self":"[Circular]"}');
  });

  it('honors LOG_LEVEL', () => {
    process.env['LOG_LEVEL'] = 'warn';
    logger.debug('d');
    logger.info('i');
    logger.warn('w');
    logger.error('e');

    expect(info).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledTimes(1);
  });

  it('defaults to info, which hides debug', () => {
    delete process.env['LOG_LEVEL'];
    logger.debug('d');
    logger.info('i');

    expect(info).toHaveBeenCalledTimes(1);
    expect(info.mock.calls[0]?.[0]).toContain('[INFO] i');
  });
});

describe('Error handler logging', () => {
  const originalLevel = process.env['LOG_LEVEL'];

  function handle(err: Error) {
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() };
    const req = { method: 'GET', originalUrl: '/api/v1/things' } as Request;
    errorHandler(err, req, res as unknown as Response, vi.fn() as unknown as NextFunction);
    return res;
  }

  beforeEach(() => {
    process.env['LOG_LEVEL'] = 'debug';
  });

  afterEach(() => {
    process.env['LOG_LEVEL'] = originalLevel;
    vi.restoreAllMocks();
  });

  it('logs an unexpected error at error level with its message and stack', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = handle(new Error('Operation `incidents.find()` buffering timed out'));

    expect(res.status).toHaveBeenCalledWith(500);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    const line = String(errorSpy.mock.calls[0]?.[0]);
    expect(line).toContain('500 INTERNAL_SERVER_ERROR');
    expect(line).toContain('buffering timed out');
    expect(line).toContain('at ');
  });

  it('logs client errors (4xx) at info, not error', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const res = handle(new ApiError(401, 'Session expired', 'UNAUTHORIZED'));

    expect(res.status).toHaveBeenCalledWith(401);
    expect(errorSpy).not.toHaveBeenCalled();
    expect(String(infoSpy.mock.calls[0]?.[0])).toContain('401 UNAUTHORIZED: Session expired');
  });
});
