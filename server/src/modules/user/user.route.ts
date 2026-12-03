import { Router } from 'express';
import { userController } from './user.controller.js';
import { authenticateUser } from '../../shared/middleware/auth.middleware.js';
import { authorizeRoles } from '../../shared/middleware/role.middleware.js';
import { validateRequest } from '../../shared/middleware/validate.js';
import { USER_ROLES } from './user.types.js';
import { updateUserSchema, userIdParamSchema, userQuerySchema } from './user.validation.js';

const router: Router = Router();

/**
 * @route GET /me
 * @desc Get the profile of the currently authenticated user
 * @access Protected
 */
router.get('/me', authenticateUser, userController.getCurrentUser);

/**
 * @route GET /
 * @desc List users with pagination and role / isActive filters (e.g. responder directory)
 * @access Protected (admin)
 */
router.get(
  '/',
  authenticateUser,
  authorizeRoles(USER_ROLES.ADMIN),
  validateRequest({ query: userQuerySchema }),
  userController.listUsers,
);

/**
 * @route PATCH /:id
 * @desc Change a user's role and/or active status
 * @access Protected (admin)
 */
router.patch(
  '/:id',
  authenticateUser,
  authorizeRoles(USER_ROLES.ADMIN),
  validateRequest({ params: userIdParamSchema, body: updateUserSchema }),
  userController.updateUser,
);

export const userRouter = router;
