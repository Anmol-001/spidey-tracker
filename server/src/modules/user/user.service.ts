import { QueryFilter, Types } from 'mongoose';
import { User } from './user.model.js';
import { RefreshToken } from '../auth/refreshToken.model.js';
import { socketManager } from '../../shared/socket/socket.server.js';
import { ApiError } from '../../shared/utils/apiError.js';
import { buildPaginationMeta } from '../../shared/utils/pagination.js';
import { PaginationMetaDto } from '../../shared/types/api.types.js';
import { IUser, IUserDocument, USER_ROLES } from './user.types.js';
import type { UserResponseDto } from './user.types.js';
import type { UpdateUserInput, UserQueryInput } from './user.validation.js';

/**
 * Public user fields; passwordHash is never selected
 */
const USER_PUBLIC_FIELDS = '_id username email role isActive createdAt updatedAt';

/**
 * Maps a persisted user to its sanitized response DTO
 */
function toUserResponseDto(
  user: Omit<IUser, 'passwordHash'> & { _id: Types.ObjectId },
): UserResponseDto {
  return {
    id: user._id.toString(),
    username: user.username,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

/**
 * User Service handling domain business logic for user profile and administration operations
 */
export class UserService {
  /**
   * Lists users with optional role / active filters (admin directory)
   *
   * @param query - Validated pagination and filter parameters
   * @returns Paginated sanitized users, newest first
   */
  public async listUsers(
    query: UserQueryInput,
  ): Promise<{ items: UserResponseDto[]; pagination: PaginationMetaDto }> {
    const filter: QueryFilter<IUserDocument> = {};

    if (query.role) {
      filter.role = query.role;
    }
    if (query.isActive !== undefined) {
      filter.isActive = query.isActive;
    }

    const [docs, total] = await Promise.all([
      User.find(filter)
        .select(USER_PUBLIC_FIELDS)
        .sort({ createdAt: -1, _id: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .lean()
        .exec(),
      User.countDocuments(filter).exec(),
    ]);

    return {
      items: docs.map(toUserResponseDto),
      pagination: buildPaginationMeta(query.page, query.limit, total),
    };
  }

  /**
   * Changes a user's role and/or active status (admin operation)
   *
   * @param id - Target user ID
   * @param input - Validated role / isActive changes
   * @param actorId - ID of the admin performing the change
   * @returns Updated sanitized UserResponseDto
   * @throws ApiError 400 if no change is provided
   * @throws ApiError 403 if the admin tries to demote or deactivate their own account
   * @throws ApiError 404 if the user does not exist
   */
  public async updateUser(
    id: string,
    input: UpdateUserInput,
    actorId: string,
  ): Promise<UserResponseDto> {
    if (input.role === undefined && input.isActive === undefined) {
      throw ApiError.badRequest('At least one of role or isActive is required');
    }

    // Prevents an admin locking themselves out; the acting admin always remains an admin
    if (
      id === actorId &&
      (input.isActive === false || (input.role && input.role !== USER_ROLES.ADMIN))
    ) {
      throw ApiError.forbidden('Admins cannot demote or deactivate their own account');
    }

    const user = await User.findByIdAndUpdate(
      id,
      { $set: input },
      { returnDocument: 'after', runValidators: true },
    )
      .select(USER_PUBLIC_FIELDS)
      .lean()
      .exec();

    if (!user) {
      throw ApiError.notFound('User not found');
    }

    if (input.isActive === false) {
      // HTTP requests are re-checked per request; sessions and live sockets must be ended explicitly
      await RefreshToken.deleteMany({ userId: user._id }).exec();
      socketManager.disconnectUser(id);
    }

    return toUserResponseDto(user);
  }

  /**
   * Promotes an existing account to an active admin. Used by the bootstrap CLI,
   * never exposed over HTTP.
   *
   * @param email - Email of an already registered account
   * @returns Updated sanitized UserResponseDto
   * @throws ApiError 404 if no account uses that email
   */
  public async promoteToAdmin(email: string): Promise<UserResponseDto> {
    const user = await User.findOneAndUpdate(
      { email: email.trim().toLowerCase() },
      { $set: { role: USER_ROLES.ADMIN, isActive: true } },
      { returnDocument: 'after' },
    )
      .select(USER_PUBLIC_FIELDS)
      .lean()
      .exec();

    if (!user) {
      throw ApiError.notFound('No account with that email. Register it first.');
    }

    return toUserResponseDto(user);
  }
}

export const userService = new UserService();
