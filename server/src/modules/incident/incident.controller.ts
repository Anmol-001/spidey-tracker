import { Request, Response, NextFunction } from 'express';
import { incidentService } from './incident.service.js';
import { successResponse } from '../../shared/utils/apiResponse.js';
import { IncidentQueryInput } from './incident.validation.js';
import { getValidatedQuery } from '../../shared/middleware/validate.js';

/**
 * Incident Controller handling HTTP transport for incident endpoints
 */
export class IncidentController {
  /**
   * Handles incident creation request
   *
   * @param req - Express Request containing validated body and authenticated user identity
   * @param res - Express Response returning HTTP 201 Created with incident response DTO
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public createIncident = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const incident = await incidentService.createIncident(req.body, req.user!.id);
      res.status(201).json(successResponse('Incident reported successfully', incident));
    } catch (error) {
      next(error);
    }
  };

  /**
   * Handles incident listing request with pagination and filtering
   *
   * @param _req - Express Request containing validated query parameters
   * @param res - Express Response returning HTTP 200 OK with paginated incidents
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public getIncidents = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = getValidatedQuery<IncidentQueryInput>(res);
      const result = await incidentService.getIncidents(query);
      res.status(200).json(successResponse('Incidents retrieved successfully', result));
    } catch (error) {
      next(error);
    }
  };

  /**
   * Handles incident retrieval by unique ID
   *
   * @param req - Express Request containing validated ID path parameter
   * @param res - Express Response returning HTTP 200 OK with incident response DTO
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public getIncidentById = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const incident = await incidentService.getIncidentById(req.params['id'] as string);
      res.status(200).json(successResponse('Incident retrieved successfully', incident));
    } catch (error) {
      next(error);
    }
  };

  /**
   * Handles incident assignment to a responder (admin only)
   *
   * @param req - Express Request containing validated ID param and responderId body
   * @param res - Express Response returning HTTP 200 OK with updated incident detail DTO
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public assignIncident = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const incident = await incidentService.assignIncident(
        req.params['id'] as string,
        req.body,
        req.user!.id,
      );
      res.status(200).json(successResponse('Incident assigned successfully', incident));
    } catch (error) {
      next(error);
    }
  };

  /**
   * Handles incident status transitions (admin or assigned responder)
   *
   * @param req - Express Request containing validated ID param and status body
   * @param res - Express Response returning HTTP 200 OK with updated incident detail DTO
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public updateIncidentStatus = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const incident = await incidentService.updateIncidentStatus(
        req.params['id'] as string,
        req.body,
        req.user!,
      );
      res.status(200).json(successResponse('Incident status updated successfully', incident));
    } catch (error) {
      next(error);
    }
  };
}

export const incidentController = new IncidentController();
