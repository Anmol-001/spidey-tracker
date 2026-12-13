import { apiClient, unwrap } from '../../../services/api.client';
import type { ApiResponse, Paginated } from '../../../types/api.types';
import type { ReportIncidentValues } from '../incident.schemas';
import type {
  AttachmentKind,
  Incident,
  IncidentChanges,
  IncidentClusterParams,
  IncidentClusters,
  IncidentDetail,
  IncidentFilters,
  IncidentStats,
  IncidentStatus,
  IncidentSupport,
  IncidentVerification,
} from '../incident.types';

const BASE = '/api/v1/incidents';

export async function listIncidents(filters: IncidentFilters): Promise<Paginated<Incident>> {
  const res = await apiClient.get<ApiResponse<Paginated<Incident>>>(BASE, { params: filters });
  return unwrap(res.data);
}

export async function getIncidentClusters(
  params: IncidentClusterParams,
): Promise<IncidentClusters> {
  const res = await apiClient.get<ApiResponse<IncidentClusters>>(`${BASE}/clusters`, { params });
  return unwrap(res.data);
}

export async function getIncidentStats(): Promise<IncidentStats> {
  // Day buckets follow the viewer's calendar, not the server's
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const res = await apiClient.get<ApiResponse<IncidentStats>>(`${BASE}/stats`, { params: { tz } });
  return unwrap(res.data);
}

export async function getIncident(id: string): Promise<IncidentDetail> {
  const res = await apiClient.get<ApiResponse<IncidentDetail>>(`${BASE}/${id}`);
  return unwrap(res.data);
}

export async function createIncident({
  address,
  ...rest
}: ReportIncidentValues): Promise<Incident> {
  // The API treats address as optional; send it only when filled in
  const payload = address ? { ...rest, address } : rest;
  const res = await apiClient.post<ApiResponse<Incident>>(BASE, payload);
  return unwrap(res.data);
}

export async function assignIncident(id: string, responderId: string): Promise<IncidentDetail> {
  const res = await apiClient.patch<ApiResponse<IncidentDetail>>(`${BASE}/${id}/assign`, {
    responderId,
  });
  return unwrap(res.data);
}

export async function updateIncidentStatus(
  id: string,
  status: IncidentStatus,
): Promise<IncidentDetail> {
  const res = await apiClient.patch<ApiResponse<IncidentDetail>>(`${BASE}/${id}/status`, {
    status,
  });
  return unwrap(res.data);
}

export async function updateIncident(
  id: string,
  changes: IncidentChanges,
): Promise<IncidentDetail> {
  const res = await apiClient.patch<ApiResponse<IncidentDetail>>(`${BASE}/${id}`, changes);
  return unwrap(res.data);
}

export async function updateIncidentVerification(
  id: string,
  verification: IncidentVerification,
): Promise<IncidentDetail> {
  const res = await apiClient.patch<ApiResponse<IncidentDetail>>(`${BASE}/${id}/verification`, {
    verification,
  });
  return unwrap(res.data);
}

export async function deleteIncident(id: string): Promise<void> {
  await apiClient.delete(`${BASE}/${id}`);
}

export const attachmentUrl = (incidentId: string, attachmentId: string) =>
  `${BASE}/${incidentId}/attachments/${attachmentId}`;

/** Uploads one photo as the raw request body; `resolution` photos show the finished work */
export async function uploadAttachment(
  id: string,
  photo: Blob,
  kind: AttachmentKind = 'report',
): Promise<IncidentDetail> {
  const res = await apiClient.post<ApiResponse<IncidentDetail>>(
    `${BASE}/${id}/attachments`,
    photo,
    { headers: { 'Content-Type': photo.type }, params: { kind }, timeout: 60000 },
  );
  return unwrap(res.data);
}

/** Backs a report ("me too") or withdraws that support */
export async function setIncidentSupport(id: string, support: boolean): Promise<IncidentSupport> {
  const res = support
    ? await apiClient.post<ApiResponse<IncidentSupport>>(`${BASE}/${id}/support`)
    : await apiClient.delete<ApiResponse<IncidentSupport>>(`${BASE}/${id}/support`);
  return unwrap(res.data);
}

export async function deleteAttachment(id: string, attachmentId: string): Promise<IncidentDetail> {
  const res = await apiClient.delete<ApiResponse<IncidentDetail>>(attachmentUrl(id, attachmentId));
  return unwrap(res.data);
}

/** Photos need the access token, so they are fetched as blobs rather than linked directly */
export async function fetchAttachment(url: string): Promise<Blob> {
  const res = await apiClient.get<Blob>(url, { responseType: 'blob', timeout: 60000 });
  return res.data;
}
