import { apiClient, unwrap } from '../../../services/api.client';
import type { ApiResponse, Paginated } from '../../../types/api.types';
import type { ReportIncidentValues } from '../incident.schemas';
import type { Incident, IncidentDetail, IncidentFilters, IncidentStatus } from '../incident.types';

const BASE = '/api/v1/incidents';

export async function listIncidents(filters: IncidentFilters): Promise<Paginated<Incident>> {
  const res = await apiClient.get<ApiResponse<Paginated<Incident>>>(BASE, { params: filters });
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
