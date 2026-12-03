import { Router } from 'express';
import { incidentController } from './incident.controller.js';
import { authenticateUser } from '../../shared/middleware/auth.middleware.js';
import { authorizeRoles } from '../../shared/middleware/role.middleware.js';
import { validateRequest } from '../../shared/middleware/validate.js';
import { USER_ROLES } from '../user/user.types.js';
import {
  assignIncidentSchema,
  createIncidentSchema,
  incidentIdParamSchema,
  incidentQuerySchema,
  updateIncidentStatusSchema,
} from './incident.validation.js';

const router: Router = Router();

/**
 * @route POST /api/v1/incidents
 * @desc Report a new incident
 * @access Protected (All authenticated users)
 */
router.post(
  '/',
  authenticateUser,
  validateRequest({
    body: createIncidentSchema,
  }),
  incidentController.createIncident,
);

/**
 * @route GET /api/v1/incidents
 * @desc List, filter, and paginate incidents (newest first)
 * @access Protected (All authenticated users)
 */
router.get(
  '/',
  authenticateUser,
  validateRequest({
    query: incidentQuerySchema,
  }),
  incidentController.getIncidents,
);

/**
 * @route GET /api/v1/incidents/:id
 * @desc Retrieve incident details by unique ID
 * @access Protected (All authenticated users)
 */
router.get(
  '/:id',
  authenticateUser,
  validateRequest({
    params: incidentIdParamSchema,
  }),
  incidentController.getIncidentById,
);

/**
 * @route PATCH /api/v1/incidents/:id/assign
 * @desc Assign or reassign an incident to an active responder
 * @access Protected (admin)
 */
router.patch(
  '/:id/assign',
  authenticateUser,
  authorizeRoles(USER_ROLES.ADMIN),
  validateRequest({
    params: incidentIdParamSchema,
    body: assignIncidentSchema,
  }),
  incidentController.assignIncident,
);

/**
 * @route PATCH /api/v1/incidents/:id/status
 * @desc Transition incident status (open -> in_progress -> resolved; admin may reopen)
 * @access Protected (admin, or the assigned responder)
 */
router.patch(
  '/:id/status',
  authenticateUser,
  authorizeRoles(USER_ROLES.RESPONDER, USER_ROLES.ADMIN),
  validateRequest({
    params: incidentIdParamSchema,
    body: updateIncidentStatusSchema,
  }),
  incidentController.updateIncidentStatus,
);

export const incidentRouter = router;
