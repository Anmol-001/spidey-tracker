import { useSyncExternalStore } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { tokenStorage } from '../../../services/token.storage';
import { refreshSession } from '../../../services/api.client';
import { getCurrentUser, login, logout, register, updateProfile } from '../services/auth.api';
import type { AuthUser, ProfileChanges } from '../auth.types';

export const AUTH_USER_QUERY_KEY = ['auth', 'me'] as const;

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous' | 'error';

export interface AuthState {
  user: AuthUser | undefined;
  status: AuthStatus;
  retry: () => void;
}

/**
 * Current session: the in-memory access token plus the profile it resolves to.
 * The profile key ignores the token, so a routine token refresh never refetches it;
 * the whole query cache is dropped when a session ends (see App.tsx).
 */
export function useAuth(): AuthState {
  const session = useSyncExternalStore(tokenStorage.subscribe, tokenStorage.getSnapshot);
  const signedIn = session.token !== null;

  const query = useQuery({
    queryKey: AUTH_USER_QUERY_KEY,
    queryFn: getCurrentUser,
    enabled: signedIn,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  let status: AuthStatus = 'loading';
  if (session.state === 'unavailable') status = 'error';
  else if (session.state === 'restoring') status = 'loading';
  else if (!signedIn) status = 'anonymous';
  else if (query.data) status = 'authenticated';
  else if (query.isError) status = 'error';

  return {
    user: signedIn ? query.data : undefined,
    status,
    retry: () => {
      if (session.state === 'unavailable') void refreshSession().catch(() => undefined);
      else void query.refetch();
    },
  };
}

/**
 * Signs in and keeps the access token in memory (the server sets the refresh cookie).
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
 * Saves profile changes. A new password ends every session on the server, so this device
 * signs in again with it; if that fails the user is sent to the login page.
 */
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (changes: ProfileChanges) => {
      const user = await updateProfile(changes);
      if (changes.newPassword) {
        await login({ email: user.email, password: changes.newPassword }).then(
          tokenStorage.set,
          tokenStorage.clear,
        );
      }
      return user;
    },
    onSuccess: (user) => {
      if (!tokenStorage.get()) return;
      queryClient.setQueryData(AUTH_USER_QUERY_KEY, user);
      // Incident pages and the user directory show usernames
      void queryClient.invalidateQueries();
    },
  });
}

/**
 * Returns a sign-out function: ends the session on the server, then locally.
 * Signs out locally even if the server can't be reached.
 */
export function useLogout(): () => Promise<void> {
  return async () => {
    await logout().catch(() => undefined);
    tokenStorage.clear();
  };
}
