import { Request, Response, NextFunction } from 'express';
import { incidentService } from './incident.service.js';
import { successResponse } from '../../shared/utils/apiResponse.js';
import { ApiError } from '../../shared/utils/apiError.js';
import {
  AttachmentUploadQueryInput,
  IncidentQueryInput,
  IncidentClusterQueryInput,
  IncidentStatsQueryInput,
} from './incident.validation.js';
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
   * @param req - Express Request from an authenticated user (validated query is in res.locals)
   * @param res - Express Response returning HTTP 200 OK with paginated incidents
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public getIncidents = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = getValidatedQuery<IncidentQueryInput>(res);
      const result = await incidentService.getIncidents(query, req.user!.id);
      res.status(200).json(successResponse('Incidents retrieved successfully', result));
    } catch (error) {
      next(error);
    }
  };

  /**
   * Groups the incidents in a map area into clusters for the current zoom
   *
   * @param _req - Express Request (validated query is read from res.locals)
   * @param res - Express Response returning HTTP 200 OK with clusters and the total count
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public getIncidentClusters = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = getValidatedQuery<IncidentClusterQueryInput>(res);
      const clusters = await incidentService.getIncidentClusters(query);
      res.status(200).json(successResponse('Incident clusters retrieved successfully', clusters));
    } catch (error) {
      next(error);
    }
  };

  /**
   * Handles dashboard statistics request (responders and admins)
   *
   * @param _req - Express Request containing the validated time zone query
   * @param res - Express Response returning HTTP 200 OK with incident statistics
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public getIncidentStats = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = getValidatedQuery<IncidentStatsQueryInput>(res);
      const stats = await incidentService.getIncidentStats(query);
      res.status(200).json(successResponse('Incident statistics retrieved successfully', stats));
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
      const incident = await incidentService.getIncidentById(
        req.params['id'] as string,
        req.user!.id,
      );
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

  /**
   * Handles verifying or dismissing a report (responder or admin)
   *
   * @param req - Express Request containing validated ID param and verification body
   * @param res - Express Response returning HTTP 200 OK with updated incident detail DTO
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public updateIncidentVerification = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const incident = await incidentService.updateIncidentVerification(
        req.params['id'] as string,
        req.body,
        req.user!.id,
      );
      res.status(200).json(successResponse('Incident verification updated successfully', incident));
    } catch (error) {
      next(error);
    }
  };

  /**
   * Handles incident edits (field permissions depend on the caller, see IncidentService)
   *
   * @param req - Express Request containing validated ID param and changed fields
   * @param res - Express Response returning HTTP 200 OK with updated incident detail DTO
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public updateIncident = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const incident = await incidentService.updateIncident(
        req.params['id'] as string,
        req.body,
        req.user!,
      );
      res.status(200).json(successResponse('Incident updated successfully', incident));
    } catch (error) {
      next(error);
    }
  };

  /**
   * Handles incident deletion (admin moderation)
   *
   * @param req - Express Request containing validated ID param
   * @param res - Express Response returning HTTP 204 No Content
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public deleteIncident = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      await incidentService.deleteIncident(req.params['id'] as string);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  };

  /**
   * Handles photo upload; the body is the raw image (Content-Type image/jpeg, png or webp)
   * and the `kind` query says whether it shows the problem or the finished work
   *
   * @param req - Express Request containing validated ID param and raw image body
   * @param res - Express Response returning HTTP 201 Created with updated incident detail DTO
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public addAttachment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // express.raw only yields a Buffer for the accepted image types
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        throw new ApiError(
          415,
          'Send the photo as the request body with Content-Type image/jpeg, image/png or image/webp',
          'UNSUPPORTED_MEDIA_TYPE',
        );
      }
      const { kind } = getValidatedQuery<AttachmentUploadQueryInput>(res);
      const incident = await incidentService.addAttachment(
        req.params['id'] as string,
        req.body,
        req.user!,
        kind,
      );
      res.status(201).json(successResponse('Photo added successfully', incident));
    } catch (error) {
      next(error);
    }
  };

  /**
   * Streams a stored photo
   *
   * @param req - Express Request containing validated incident and attachment IDs
   * @param res - Express Response streaming the image (cacheable: attachment IDs never change)
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public getAttachment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { filePath, contentType } = await incidentService.getAttachment(
        req.params['id'] as string,
        req.params['attachmentId'] as string,
      );
      res.type(contentType);
      res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
      res.sendFile(filePath, (error) => {
        if (error && !res.headersSent) next(ApiError.notFound('Attachment not found'));
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Handles photo removal (uploader or admin)
   *
   * @param req - Express Request containing validated incident and attachment IDs
   * @param res - Express Response returning HTTP 200 OK with updated incident detail DTO
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public deleteAttachment = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const incident = await incidentService.deleteAttachment(
        req.params['id'] as string,
        req.params['attachmentId'] as string,
        req.user!,
      );
      res.status(200).json(successResponse('Photo removed successfully', incident));
    } catch (error) {
      next(error);
    }
  };
  /**
   * Handles backing a report ("me too")
   *
   * @param req - Express Request containing validated ID param from an authenticated user
   * @param res - Express Response returning HTTP 200 OK with the support count
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public supportIncident = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await incidentService.supportIncident(
        req.params['id'] as string,
        req.user!.id,
      );
      res.status(200).json(successResponse('Support recorded', result));
    } catch (error) {
      next(error);
    }
  };

  /**
   * Handles withdrawing support for a report
   *
   * @param req - Express Request containing validated ID param from an authenticated user
   * @param res - Express Response returning HTTP 200 OK with the support count
   * @param next - Express NextFunction for forwarding unhandled errors
   */
  public withdrawSupport = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await incidentService.withdrawSupport(
        req.params['id'] as string,
        req.user!.id,
      );
      res.status(200).json(successResponse('Support withdrawn', result));
    } catch (error) {
      next(error);
    }
  };
}

export const incidentController = new IncidentController();
