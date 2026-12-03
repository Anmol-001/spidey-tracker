import { Router } from 'express';
import { healthController } from './health.controller.js';

const router: Router = Router();

/**
 * @route GET /health
 * @desc Telemetry health check endpoint
 * @access Public
 */
router.get('/', healthController.getHealth);

/**
 * @route GET /health/ready
 * @desc Readiness probe (database connectivity); 503 when not ready
 * @access Public
 */
router.get('/ready', healthController.getReadiness);

export const healthRouter = router;
