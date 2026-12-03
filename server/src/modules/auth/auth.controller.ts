import { CookieOptions, Request, Response, NextFunction } from 'express';
import { authService } from './auth.service.js';
import {
  REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_PATH,
  REFRESH_TOKEN_TTL_MS,
} from './auth.constants.js';
import { config } from '../../shared/config/config.js';
import { ApiError } from '../../shared/utils/apiError.js';
import { successResponse } from '../../shared/utils/apiResponse.js';

/**
 * httpOnly: page scripts cannot read it. SameSite=Strict: never sent by cross-site requests (CSRF).
 * Secure in production: HTTPS only (browsers treat http://localhost as secure too).
 */
const REFRESH_COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  secure: config.isProduction,
  sameSite: 'strict',
  path: REFRESH_COOKIE_PATH,
};

function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    ...REFRESH_COOKIE_OPTIONS,
    maxAge: REFRESH_TOKEN_TTL_MS,
  });
}

function readRefreshCookie(req: Request): string | undefined {
  const token: unknown = req.cookies?.[REFRESH_COOKIE_NAME];
  return typeof token === 'string' && token !== '' ? token : undefined;
}

/**
 * Authentication Controller handling HTTP transport for authentication endpoints
 */
export class AuthController {
  /**
   * Handles user registration
   *
   * @param req - Express Request containing validated registration body
   * @param res - Express Response returning HTTP 201 Created with registered user data
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = await authService.register(req.body);
      res.status(201).json(successResponse('User registered successfully', user));
    } catch (error) {
      next(error);
    }
  };

  /**
   * Handles user login authentication
   *
   * @param req - Express Request containing validated login body
   * @param res - Express Response returning HTTP 200 OK with access token and user profile,
   *   and the refresh token as an httpOnly cookie
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { refreshToken, ...result } = await authService.login(req.body);
      setRefreshCookie(res, refreshToken);
      res.status(200).json(successResponse('Login successful', result));
    } catch (error) {
      next(error);
    }
  };

  /**
   * Issues a new access token from the refresh cookie and rotates the cookie
   *
   * @param req - Express Request carrying the refresh cookie
   * @param res - Express Response returning HTTP 200 OK with a new access token
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { accessToken, refreshToken } = await authService.refresh(readRefreshCookie(req));
      if (refreshToken) {
        setRefreshCookie(res, refreshToken);
      }
      res.status(200).json(successResponse('Session refreshed', { accessToken }));
    } catch (error) {
      // A rejected session is over: drop the cookie. Other failures (e.g. database down) keep it.
      if (error instanceof ApiError && error.statusCode === 401) {
        res.clearCookie(REFRESH_COOKIE_NAME, REFRESH_COOKIE_OPTIONS);
      }
      next(error);
    }
  };

  /**
   * Ends the current session: revokes its refresh tokens and clears the cookie
   *
   * @param req - Express Request carrying the refresh cookie
   * @param res - Express Response returning HTTP 204 No Content
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public logout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await authService.logout(readRefreshCookie(req));
      res.clearCookie(REFRESH_COOKIE_NAME, REFRESH_COOKIE_OPTIONS);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  };

  /**
   * Retrieves the currently authenticated user identity from request context
   *
   * @param req - Express Request containing authenticated user identity
   * @param res - Express Response returning HTTP 200 OK with user profile
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public getCurrentUser = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = req.user;

      if (!user) {
        throw new ApiError(401, 'Unauthorized', 'UNAUTHORIZED');
      }

      res.status(200).json(
        successResponse('Authenticated user retrieved successfully', {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
        }),
      );
    } catch (error) {
      next(error);
    }
  };
}

export const authController = new AuthController();
