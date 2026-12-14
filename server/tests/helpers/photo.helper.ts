import { api } from './request.helper.js';

// 1×1 transparent PNG
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

/** Uploads a photo of the given kind (`report` when omitted) */
export const uploadPhoto = (
  incidentId: string,
  headers: Record<string, string>,
  kind?: 'report' | 'resolution',
) =>
  api
    .post(`/api/v1/incidents/${incidentId}/attachments${kind ? `?kind=${kind}` : ''}`)
    .set(headers)
    .set('Content-Type', 'image/png')
    .send(PNG);

/** Attaches the photo of the finished work that resolving an incident requires */
export const addResolutionPhoto = (incidentId: string, headers: Record<string, string>) =>
  uploadPhoto(incidentId, headers, 'resolution').expect(201);
