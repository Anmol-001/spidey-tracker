import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listActiveResponders } from '../../users/services/user.api';
import {
  assignIncident,
  createIncident,
  deleteAttachment,
  deleteIncident,
  getIncident,
  getIncidentClusters,
  getIncidentStats,
  listIncidents,
  setIncidentSupport,
  updateIncident,
  updateIncidentStatus,
  updateIncidentVerification,
  uploadAttachment,
} from '../services/incident.api';
import type {
  AttachmentKind,
  IncidentChanges,
  IncidentClusterParams,
  IncidentDetail,
  IncidentFilters,
  IncidentStatus,
  IncidentVerification,
} from '../incident.types';

export const INCIDENTS_QUERY_KEY = ['incidents'] as const;
const detailKey = (id: string) => [...INCIDENTS_QUERY_KEY, 'detail', id] as const;

export function useIncidents(filters: IncidentFilters, enabled = true) {
  return useQuery({
    queryKey: [...INCIDENTS_QUERY_KEY, 'list', filters],
    queryFn: () => listIncidents(filters),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** Map clusters; under 'list' so realtime events and mutations refresh them like lists */
export function useIncidentClusters(params: IncidentClusterParams) {
  return useQuery({
    queryKey: [...INCIDENTS_QUERY_KEY, 'list', 'clusters', params],
    queryFn: () => getIncidentClusters(params),
    placeholderData: keepPreviousData,
  });
}

/** Kept fresh by useIncidentRealtime */
export function useIncidentStats() {
  return useQuery({
    queryKey: [...INCIDENTS_QUERY_KEY, 'stats'],
    queryFn: getIncidentStats,
  });
}

export function useIncident(id: string) {
  return useQuery({
    queryKey: detailKey(id),
    queryFn: () => getIncident(id),
    retry: false,
  });
}

export function useCreateIncident() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createIncident,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: INCIDENTS_QUERY_KEY }),
  });
}

/** Stores the fresh detail returned by a mutation and refreshes lists */
function useIncidentMutation<V>(mutationFn: (vars: V) => Promise<IncidentDetail>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (incident) => {
      queryClient.setQueryData(detailKey(incident.id), incident);
      void queryClient.invalidateQueries({ queryKey: [...INCIDENTS_QUERY_KEY, 'list'] });
      void queryClient.invalidateQueries({ queryKey: [...INCIDENTS_QUERY_KEY, 'stats'] });
    },
  });
}

export function useUpdateIncident(id: string) {
  return useIncidentMutation((changes: IncidentChanges) => updateIncident(id, changes));
}

export function useUploadAttachment(id: string, kind: AttachmentKind = 'report') {
  return useIncidentMutation((photo: Blob) => uploadAttachment(id, photo, kind));
}

/** "Me too": patches the cached detail and lists with the new count, then refreshes lists */
export function useIncidentSupport(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (support: boolean) => setIncidentSupport(id, support),
    onSuccess: ({ supportCount, supportedByMe }) => {
      queryClient.setQueryData<IncidentDetail>(detailKey(id), (detail) =>
        detail ? { ...detail, supportCount, supportedByMe } : detail,
      );
      void queryClient.invalidateQueries({ queryKey: [...INCIDENTS_QUERY_KEY, 'list'] });
    },
  });
}

export function useDeleteAttachment(id: string) {
  return useIncidentMutation((attachmentId: string) => deleteAttachment(id, attachmentId));
}

export function useDeleteIncident(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => deleteIncident(id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: detailKey(id) });
      void queryClient.invalidateQueries({ queryKey: [...INCIDENTS_QUERY_KEY, 'list'] });
      void queryClient.invalidateQueries({ queryKey: [...INCIDENTS_QUERY_KEY, 'stats'] });
    },
  });
}

export function useAssignIncident(id: string) {
  return useIncidentMutation((responderId: string) => assignIncident(id, responderId));
}

export function useUpdateIncidentStatus(id: string) {
  return useIncidentMutation((status: IncidentStatus) => updateIncidentStatus(id, status));
}

export function useUpdateIncidentVerification(id: string) {
  return useIncidentMutation((verification: IncidentVerification) =>
    updateIncidentVerification(id, verification),
  );
}

export function useActiveResponders(enabled: boolean) {
  return useQuery({
    queryKey: ['users', 'responders', 'active'] as const,
    queryFn: listActiveResponders,
    enabled,
    staleTime: 60 * 1000,
  });
}
