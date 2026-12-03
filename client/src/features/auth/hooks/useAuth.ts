import { useSyncExternalStore } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { tokenStorage } from '../../../services/token.storage';
import { getCurrentUser, login, register } from '../services/auth.api';
import type { AuthUser } from '../auth.types';

export const AUTH_USER_QUERY_KEY = ['auth', 'me'] as const;

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous' | 'error';

export interface AuthState {
  user: AuthUser | undefined;
  status: AuthStatus;
  retry: () => void;
}

/**
 * Current session: the stored token plus the profile it resolves to.
 * The token is part of the query key, so signing in as someone else never reuses a cached profile.
 */
export function useAuth(): AuthState {
  const token = useSyncExternalStore(tokenStorage.subscribe, tokenStorage.get);

  const query = useQuery({
    queryKey: [...AUTH_USER_QUERY_KEY, token],
    queryFn: getCurrentUser,
    enabled: token !== null,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  let status: AuthStatus = 'loading';
  if (token === null) status = 'anonymous';
  else if (query.data) status = 'authenticated';
  else if (query.isError) status = 'error';

  return {
    user: token === null ? undefined : query.data,
    status,
    retry: () => void query.refetch(),
  };
}

/**
 * Signs in and stores the access token.
 */
export function useLogin() {
  return useMutation({
    mutationFn: async (payload: { email: string; password: string }) => {
      tokenStorage.set(await login(payload));
    },
  });
}

/**
 * Registers a citizen account, then signs in with the same credentials.
 */
export function useRegister() {
  return useMutation({
    mutationFn: async (payload: { username: string; email: string; password: string }) => {
      await register(payload);
      tokenStorage.set(await login({ email: payload.email, password: payload.password }));
    },
  });
}

/**
 * Returns a sign-out function that drops the token and every cached server response.
 */
export function useLogout(): () => void {
  const queryClient = useQueryClient();
  return () => {
    tokenStorage.clear();
    queryClient.clear();
  };
}
