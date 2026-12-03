import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import { User } from '../user/user.model.js';
import { RefreshToken } from './refreshToken.model.js';
import { REFRESH_TOKEN_REUSE_GRACE_MS, REFRESH_TOKEN_TTL_MS } from './auth.constants.js';
import { ApiError } from '../../shared/utils/apiError.js';
import { generateAccessToken } from '../../shared/utils/jwt.util.js';
import type {
  LoginInput,
  LoginResult,
  RefreshResult,
  RegisterInput,
  RegisteredUser,
} from './auth.types.js';

/**
 * Number of salt rounds for bcrypt password hashing
 */
const SALT_ROUNDS = 12;

/** Refresh tokens are 256-bit random values, so a fast hash is enough to store them safely */
const hashToken = (token: string): string =>
  crypto.createHash('sha256').update(token).digest('hex');

const sessionExpired = (): ApiError => new ApiError(401, 'Session expired', 'UNAUTHORIZED');

/**
 * Issues and stores a new refresh token in the given session family
 */
async function createRefreshToken(userId: Types.ObjectId, familyId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString('base64url');
  await RefreshToken.create({
    tokenHash: hashToken(token),
    userId,
    familyId,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
  });
  return token;
}

/**
 * Authentication Service handling domain business logic for auth operations
 */
export class AuthService {
  /**
   * Registers a new user account in the system
   *
   * @param input - Registration payload containing username, email, and plain password
   * @returns Explicitly constructed registered user data
   */
  public async register(input: RegisterInput): Promise<RegisteredUser> {
    const email = input.email.trim().toLowerCase();
    const username = input.username.trim();

    // 1. Check duplicate email
    const existingEmail = await User.findOne({ email }).select('_id').lean().exec();

    if (existingEmail) {
      throw new ApiError(409, 'An account with this email already exists.', 'CONFLICT');
    }

    // 2. Check duplicate username
    const existingUsername = await User.findOne({ username }).select('_id').lean().exec();

    if (existingUsername) {
      throw new ApiError(409, 'This username is already taken.', 'CONFLICT');
    }

    // 3. Hash password with bcryptjs (12 salt rounds)
    const hashedPassword = await bcrypt.hash(input.password, SALT_ROUNDS);

    // 4. Persist user with race condition error handling
    try {
      const user = new User({
        username,
        email,
        passwordHash: hashedPassword,
      });

      await user.save();

      // 5. Return explicitly constructed response
      return {
        id: user._id.toString(),
        username: user.username,
        email: user.email,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      };
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code: number }).code === 11000
      ) {
        const mongoError = error as {
          keyPattern?: Record<string, number>;
          keyValue?: Record<string, unknown>;
          message?: string;
        };

        // Priority 1: Structured index pattern (keyPattern)
        if (mongoError.keyPattern) {
          if (mongoError.keyPattern.email) {
            throw new ApiError(409, 'An account with this email already exists.', 'CONFLICT');
          }
          if (mongoError.keyPattern.username) {
            throw new ApiError(409, 'This username is already taken.', 'CONFLICT');
          }
        }

        // Priority 2: Structured duplicate key values (keyValue)
        if (mongoError.keyValue) {
          if ('email' in mongoError.keyValue) {
            throw new ApiError(409, 'An account with this email already exists.', 'CONFLICT');
          }
          if ('username' in mongoError.keyValue) {
            throw new ApiError(409, 'This username is already taken.', 'CONFLICT');
          }
        }

        // Priority 3: Fallback string inspection of error message
        if (typeof mongoError.message === 'string') {
          if (mongoError.message.includes('email')) {
            throw new ApiError(409, 'An account with this email already exists.', 'CONFLICT');
          }
          if (mongoError.message.includes('username')) {
            throw new ApiError(409, 'This username is already taken.', 'CONFLICT');
          }
        }
      }

      if (error instanceof Error) {
        throw error;
      }

      throw new Error('An unexpected error occurred during user registration.');
    }
  }

  /**
   * Authenticates user with credentials and starts a session
   *
   * @param input - Login credentials containing email and password
   * @returns Access token, user profile, and the refresh token for the session cookie
   */
  public async login(input: LoginInput): Promise<LoginResult> {
    const email = input.email.trim().toLowerCase();

    // 1. Lookup user by normalized email and include passwordHash
    const user = await User.findOne({ email }).select('+passwordHash').exec();

    if (!user || user.isActive !== true) {
      throw new ApiError(401, 'Invalid email or password.', 'UNAUTHORIZED');
    }

    // 2. Verify password
    const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);

    if (!isPasswordValid) {
      throw new ApiError(401, 'Invalid email or password.', 'UNAUTHORIZED');
    }

    // 3. Generate access token
    const accessToken = generateAccessToken({
      sub: user._id.toString(),
      email: user.email,
    });

    // 4. Start a new session family
    const refreshToken = await createRefreshToken(user._id, crypto.randomUUID());

    // 5. Return explicitly constructed response
    return {
      accessToken,
      refreshToken,
      user: {
        id: user._id.toString(),
        username: user.username,
        email: user.email,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    };
  }

  /**
   * Exchanges a refresh token for a new access token, rotating the refresh token.
   *
   * @param token - Refresh token from the session cookie
   * @returns New access token, plus a new refresh token unless a concurrent request already rotated it
   * @throws ApiError 401 for missing, unknown, expired or revoked tokens, or inactive users
   */
  public async refresh(token: string | undefined): Promise<RefreshResult> {
    const stored = token
      ? await RefreshToken.findOne({ tokenHash: hashToken(token) })
          .lean()
          .exec()
      : null;

    // The TTL monitor deletes expired tokens lazily, so expiry is checked here too
    if (!stored || stored.expiresAt.getTime() <= Date.now()) {
      throw sessionExpired();
    }

    if (
      stored.rotatedAt &&
      Date.now() - stored.rotatedAt.getTime() > REFRESH_TOKEN_REUSE_GRACE_MS
    ) {
      // An old token came back after it was replaced: assume it was stolen and end the session
      await RefreshToken.deleteMany({ familyId: stored.familyId }).exec();
      throw sessionExpired();
    }

    const user = await User.findById(stored.userId).select('email isActive').lean().exec();

    if (!user || user.isActive !== true) {
      throw sessionExpired();
    }

    const accessToken = generateAccessToken({ sub: user._id.toString(), email: user.email });

    // Atomic claim: of two requests presenting the same token, only one rotates it.
    // The other (another tab, same moment) still gets an access token; the browser
    // already holds the newer cookie from the winning response.
    const claim = await RefreshToken.updateOne(
      { _id: stored._id, rotatedAt: null },
      { $set: { rotatedAt: new Date() } },
    ).exec();

    if (claim.modifiedCount === 0) {
      return { accessToken };
    }

    return { accessToken, refreshToken: await createRefreshToken(user._id, stored.familyId) };
  }

  /**
   * Ends the session the refresh token belongs to (all of its rotated tokens).
   * Unknown or missing tokens are ignored so sign-out always succeeds.
   *
   * @param token - Refresh token from the session cookie
   */
  public async logout(token: string | undefined): Promise<void> {
    if (!token) return;

    const stored = await RefreshToken.findOne({ tokenHash: hashToken(token) })
      .select('familyId')
      .lean()
      .exec();

    if (stored) {
      await RefreshToken.deleteMany({ familyId: stored.familyId }).exec();
    }
  }
}

export const authService = new AuthService();
