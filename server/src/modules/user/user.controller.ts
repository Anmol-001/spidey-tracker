import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../../shared/utils/apiError.js';
import { successResponse } from '../../shared/utils/apiResponse.js';
import { getValidatedQuery } from '../../shared/middleware/validate.js';
import { userService } from './user.service.js';
import { UserQueryInput } from './user.validation.js';

/**
 * User Controller handling HTTP transport for user profile and administration endpoints
 */
export class UserController {
  /**
   * Retrieves the profile of the currently authenticated user
   *
   * @param req - Express Request containing authenticated user identity in req.user
   * @param res - Express Response returning HTTP 200 OK with sanitized user profile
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

      res.status(200).json(successResponse('User profile retrieved successfully', user));
    } catch (error) {
      next(error);
    }
  };

  /**
   * Changes the current user's username, email and/or password
   *
   * @param req - Express Request containing the validated changes and current password
   * @param res - Express Response returning HTTP 200 OK with the updated profile
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public updateCurrentUser = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = await userService.updateProfile(req.user!.id, req.body);
      res.status(200).json(successResponse('Profile updated successfully', user));
    } catch (error) {
      next(error);
    }
  };

  /**
   * Lists users with pagination and role / active filters (admin only)
   *
   * @param _req - Express Request containing validated query parameters
   * @param res - Express Response returning HTTP 200 OK with paginated users
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public listUsers = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await userService.listUsers(getValidatedQuery<UserQueryInput>(res));
      res.status(200).json(successResponse('Users retrieved successfully', result));
    } catch (error) {
      next(error);
    }
  };

  /**
   * Changes a user's role and/or active status (admin only)
   *
   * @param req - Express Request containing validated ID param and body
   * @param res - Express Response returning HTTP 200 OK with updated user
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public updateUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = await userService.updateUser(req.params['id'] as string, req.body, req.user!.id);
      res.status(200).json(successResponse('User updated successfully', user));
    } catch (error) {
      next(error);
    }
  };
}

export const userController = new UserController();
