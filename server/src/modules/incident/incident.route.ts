import express, { Router } from 'express';
import { incidentController } from './incident.controller.js';
import { authenticateUser } from '../../shared/middleware/auth.middleware.js';
import { authorizeRoles } from '../../shared/middleware/role.middleware.js';
import { validateRequest } from '../../shared/middleware/validate.js';
import { USER_ROLES } from '../user/user.types.js';
import { ATTACHMENT_TYPES, MAX_ATTACHMENT_BYTES } from './incident.constants.js';
import {
  assignIncidentSchema,
  attachmentParamSchema,
  attachmentUploadQuerySchema,
  createIncidentSchema,
  incidentClusterQuerySchema,
  incidentIdParamSchema,
  incidentQuerySchema,
  incidentStatsQuerySchema,
  updateIncidentSchema,
  updateIncidentStatusSchema,
  updateIncidentVerificationSchema,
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
 * @route GET /api/v1/incidents/clusters
 * @desc Map clusters: matching incidents in an area, grouped for the given zoom
 * @access Protected (All authenticated users)
 * Registered before /:id so "clusters" is not parsed as an incident ID.
 */
router.get(
  '/clusters',
  authenticateUser,
  validateRequest({
    query: incidentClusterQuerySchema,
  }),
  incidentController.getIncidentClusters,
);

/**
 * @route GET /api/v1/incidents/stats
 * @desc Dashboard statistics: counts, reports per day, responder workload
 * @access Protected (responder, admin)
 * Registered before /:id so "stats" is not parsed as an incident ID.
 */
router.get(
  '/stats',
  authenticateUser,
  authorizeRoles(USER_ROLES.RESPONDER, USER_ROLES.ADMIN),
  validateRequest({
    query: incidentStatsQuerySchema,
  }),
  incidentController.getIncidentStats,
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

/**
 * @route PATCH /api/v1/incidents/:id/verification
 * @desc Verify or dismiss a report (or return it to unverified)
 * @access Protected (responder, admin; no assignment needed, so reports can be checked first)
 */
router.patch(
  '/:id/verification',
  authenticateUser,
  authorizeRoles(USER_ROLES.RESPONDER, USER_ROLES.ADMIN),
  validateRequest({
    params: incidentIdParamSchema,
    body: updateIncidentVerificationSchema,
  }),
  incidentController.updateIncidentVerification,
);

/**
 * @route PATCH /api/v1/incidents/:id
 * @desc Edit incident fields (reporter while open; assigned responder triage; admin anything)
 * @access Protected (field-level rules in IncidentService.updateIncident)
 */
router.patch(
  '/:id',
  authenticateUser,
  validateRequest({
    params: incidentIdParamSchema,
    body: updateIncidentSchema,
  }),
  incidentController.updateIncident,
);

/**
 * @route DELETE /api/v1/incidents/:id
 * @desc Permanently delete an incident and its photos (moderation)
 * @access Protected (admin)
 */
router.delete(
  '/:id',
  authenticateUser,
  authorizeRoles(USER_ROLES.ADMIN),
  validateRequest({
    params: incidentIdParamSchema,
  }),
  incidentController.deleteIncident,
);

/**
 * @route POST /api/v1/incidents/:id/support
 * @desc Back a report ("me too"); repeating it changes nothing
 * @access Protected (All authenticated users except the reporter)
 */
router.post(
  '/:id/support',
  authenticateUser,
  validateRequest({
    params: incidentIdParamSchema,
  }),
  incidentController.supportIncident,
);

/**
 * @route DELETE /api/v1/incidents/:id/support
 * @desc Withdraw support for a report
 * @access Protected (All authenticated users)
 */
router.delete(
  '/:id/support',
  authenticateUser,
  validateRequest({
    params: incidentIdParamSchema,
  }),
  incidentController.withdrawSupport,
);

/**
 * @route POST /api/v1/incidents/:id/attachments?kind=report|resolution
 * @desc Attach a photo (raw JPEG / PNG / WebP body, max 5 MB, max 5 of each kind per incident).
 *   `report` photos show the problem; `resolution` photos show the finished work.
 * @access Protected (report: reporter, assigned responder, admin;
 *   resolution: assigned responder, admin)
 */
router.post(
  '/:id/attachments',
  authenticateUser,
  validateRequest({
    params: incidentIdParamSchema,
    query: attachmentUploadQuerySchema,
  }),
  // Parsed after authentication so anonymous requests never buffer an upload
  express.raw({ type: Object.keys(ATTACHMENT_TYPES), limit: MAX_ATTACHMENT_BYTES }),
  incidentController.addAttachment,
);

/**
 * @route GET /api/v1/incidents/:id/attachments/:attachmentId
 * @desc Download a photo
 * @access Protected (All authenticated users)
 */
router.get(
  '/:id/attachments/:attachmentId',
  authenticateUser,
  validateRequest({
    params: attachmentParamSchema,
  }),
  incidentController.getAttachment,
);

/**
 * @route DELETE /api/v1/incidents/:id/attachments/:attachmentId
 * @desc Remove a photo
 * @access Protected (uploader, admin)
 */
router.delete(
  '/:id/attachments/:attachmentId',
  authenticateUser,
  validateRequest({
    params: attachmentParamSchema,
  }),
  incidentController.deleteAttachment,
);

export const incidentRouter = router;
