import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ApiError } from '../utils/apiError.js';
import { verifyAccessToken } from '../utils/jwt.util.js';
import { User } from '../../modules/user/user.model.js';
import type { UserResponseDto } from '../../modules/user/user.types.js';

/**
 * Verifies an access token and loads the active user it belongs to.
 * Shared by the HTTP middleware and the Socket.IO handshake.
 *
 * @returns The user plus the token's expiry (epoch seconds, if present)
 * @throws ApiError 401 for invalid/expired tokens or missing/inactive users
 */
export async function resolveAuthenticatedUser(
  token: string,
): Promise<{ user: UserResponseDto; expiresAt: number | undefined }> {
  let payload: ReturnType<typeof verifyAccessToken> & { exp?: number };
  try {
    payload = verifyAccessToken(token);
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      throw new ApiError(401, 'Unauthorized', 'UNAUTHORIZED');
    }
    throw error;
  }

  if (!payload?.sub) {
    throw new ApiError(401, 'Unauthorized', 'UNAUTHORIZED');
  }

  const user = await User.findById(payload.sub)
    .select('_id username email role isActive createdAt updatedAt')
    .lean()
    .exec();

  if (!user || user.isActive !== true) {
    throw new ApiError(401, 'Unauthorized', 'UNAUTHORIZED');
  }

  return {
    user: {
      id: user._id.toString(),
      username: user.username,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      createdAt: new Date(user.createdAt).toISOString(),
      updatedAt: new Date(user.updatedAt).toISOString(),
    },
    expiresAt: payload.exp,
  };
}

/**
 * Authentication middleware that verifies JWT Bearer tokens and attaches
 * authenticated user identity to req.user.
 */
export const authenticateUser = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new ApiError(401, 'Unauthorized', 'UNAUTHORIZED');
    }

    const [, token] = authHeader.split(' ');

    if (!token || token.trim() === '') {
      throw new ApiError(401, 'Unauthorized', 'UNAUTHORIZED');
    }

    req.user = (await resolveAuthenticatedUser(token)).user;
    next();
  } catch (error) {
    next(error);
  }
};
