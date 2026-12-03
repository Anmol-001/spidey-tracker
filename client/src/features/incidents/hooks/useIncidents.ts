import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listActiveResponders } from '../../users/services/user.api';
import {
  assignIncident,
  createIncident,
  getIncident,
  listIncidents,
  updateIncidentStatus,
} from '../services/incident.api';
import type { IncidentDetail, IncidentFilters, IncidentStatus } from '../incident.types';

export const INCIDENTS_QUERY_KEY = ['incidents'] as const;
const detailKey = (id: string) => [...INCIDENTS_QUERY_KEY, 'detail', id] as const;

export function useIncidents(filters: IncidentFilters) {
  return useQuery({
    queryKey: [...INCIDENTS_QUERY_KEY, 'list', filters],
    queryFn: () => listIncidents(filters),
    placeholderData: keepPreviousData,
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
    },
  });
}

export function useAssignIncident(id: string) {
  return useIncidentMutation((responderId: string) => assignIncident(id, responderId));
}

export function useUpdateIncidentStatus(id: string) {
  return useIncidentMutation((status: IncidentStatus) => updateIncidentStatus(id, status));
}

export function useActiveResponders(enabled: boolean) {
  return useQuery({
    queryKey: ['users', 'responders', 'active'] as const,
    queryFn: listActiveResponders,
    enabled,
    staleTime: 60 * 1000,
  });
}
