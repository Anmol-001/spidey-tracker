import { Request, Response, NextFunction, ErrorRequestHandler } from 'express';
import { ApiError } from '../utils/apiError.js';
import { errorResponse } from '../utils/apiResponse.js';
import { logger } from '../config/logger.js';
import { config } from '../config/config.js';

/**
 * Global Error Handling Middleware.
 * Intercepts all operational and unhandled exceptions, formatting them into standard ApiResponse JSON.
 */
export const errorHandler: ErrorRequestHandler = (
  err: Error | ApiError,
  req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  let statusCode = 500;
  let message = 'Internal server error';
  let code = 'INTERNAL_SERVER_ERROR';
  let details: unknown = undefined;

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
    code = err.code;
    details = err.details;
  } else if (
    typeof err === 'object' &&
    err !== null &&
    (('status' in err && (err as { status?: number }).status === 413) ||
      ('statusCode' in err && (err as { statusCode?: number }).statusCode === 413) ||
      ('type' in err && (err as { type?: string }).type === 'entity.too.large'))
  ) {
    statusCode = 413;
    // body-parser reports the limit of the parser that rejected the body (JSON 1MB, photos 5MB)
    const limit = 'limit' in err && typeof err.limit === 'number' ? err.limit : 1024 * 1024;
    message = `Request entity too large. Maximum size is ${Math.round(limit / 1024 / 1024)}MB.`;
    code = 'PAYLOAD_TOO_LARGE';
  } else if ('type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
    // body-parser could not parse the body (e.g. malformed JSON): the client's mistake, not ours
    statusCode = 400;
    message = 'Request body is not valid JSON.';
    code = 'BAD_REQUEST';
  } else if (err instanceof Error) {
    message = config.isProduction ? 'Internal server error' : err.message;
    details = config.isProduction ? undefined : { stack: err.stack };
  }

  if (statusCode >= 500) {
    // The response hides the cause in production; the log is where it must survive
    logger.error(`[${req.method}] ${req.originalUrl} - ${statusCode} ${code}`, err);
  } else {
    // Rejected input, expired sessions, missing records: normal traffic, not server faults.
    // Every signed-out page load, for one, gets a 401 from POST /auth/refresh.
    logger.info(`[${req.method}] ${req.originalUrl} - ${statusCode} ${code}: ${message}`);
  }

  res.status(statusCode).json(errorResponse(message, code, details));
};
