import bcrypt from 'bcryptjs';
import { mongo, QueryFilter, Types } from 'mongoose';
import { User } from './user.model.js';
import { RefreshToken } from '../auth/refreshToken.model.js';
import { SALT_ROUNDS } from '../auth/auth.constants.js';
import { socketManager } from '../../shared/socket/socket.server.js';
import { ApiError } from '../../shared/utils/apiError.js';
import { buildPaginationMeta } from '../../shared/utils/pagination.js';
import { PaginationMetaDto } from '../../shared/types/api.types.js';
import { IUser, IUserDocument, USER_ROLES } from './user.types.js';
import type { UserResponseDto } from './user.types.js';
import type { UpdateProfileInput, UpdateUserInput, UserQueryInput } from './user.validation.js';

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
   * Changes a user's own username, email and/or password
   *
   * @param id - ID of the authenticated user
   * @param input - Validated changes plus the current password
   * @returns Updated sanitized UserResponseDto
   * @throws ApiError 403 if the current password is wrong (401 would mean the session is over)
   * @throws ApiError 404 if the user does not exist
   * @throws ApiError 409 if the username or email is taken
   */
  public async updateProfile(
    id: string,
    { currentPassword, newPassword, username, email }: UpdateProfileInput,
  ): Promise<UserResponseDto> {
    const current = await User.findById(id).select('passwordHash').lean().exec();

    if (!current) {
      throw ApiError.notFound('User not found');
    }
    if (!(await bcrypt.compare(currentPassword, current.passwordHash))) {
      throw ApiError.forbidden('Current password is incorrect');
    }

    const changes = {
      ...(username !== undefined && { username }),
      ...(email !== undefined && { email }),
      ...(newPassword !== undefined && {
        passwordHash: await bcrypt.hash(newPassword, SALT_ROUNDS),
      }),
    };

    const user = await User.findByIdAndUpdate(
      id,
      { $set: changes },
      { returnDocument: 'after', runValidators: true },
    )
      .select(USER_PUBLIC_FIELDS)
      .lean()
      .exec()
      .catch((error: unknown) => {
        // The unique indexes decide, so concurrent claims on a name cannot both succeed
        if (error instanceof mongo.MongoServerError && error.code === 11000) {
          throw new ApiError(
            409,
            error['keyPattern']?.email
              ? 'An account with this email already exists.'
              : 'This username is already taken.',
            'CONFLICT',
          );
        }
        throw error;
      });

    if (!user) {
      throw ApiError.notFound('User not found');
    }

    if (newPassword !== undefined) {
      // Ends every session, this one included: the client signs in again with the new password
      await RefreshToken.deleteMany({ userId: user._id }).exec();
    }

    return toUserResponseDto(user);
  }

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

    // HTTP requests are re-checked per request; sessions and live sockets must be ended explicitly
    if (input.isActive === false) {
      await RefreshToken.deleteMany({ userId: user._id }).exec();
    }
    // A role change only reconnects the client, into the rooms its new role may join
    if (input.isActive === false || input.role) {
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
