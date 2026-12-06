import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authKeys } from './keys';
import { getMe, login, register, logout } from './api';
import { queryClient as globalQueryClient } from '@/app/queryClient';
import type { LoginPayload, RegisterPayload } from './api';

export function useMe() {
  return useQuery({
    queryKey: authKeys.me,
    queryFn: getMe,
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false, // Prevent refetch loop on unauthenticated visits
  });
}

export function useLoginMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: LoginPayload) => login(payload),
    onSuccess: (data) => {
      qc.setQueryData(authKeys.me, data);
    },
  });
}

export function useRegisterMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: RegisterPayload) => register(payload),
    onSuccess: (data) => {
      // Auto-login: prime the me cache with the registered user
      qc.setQueryData(authKeys.me, data);
    },
  });
}

export function useLogoutMutation() {
  return useMutation({
    mutationFn: logout,
    onMutate: () => {
      // Immediately clear the me query so SessionProvider sees 'unauthenticated'
      globalQueryClient.removeQueries({ queryKey: authKeys.me });
    },
    onSettled: () => {
      // Full cache clear after the request completes
      globalQueryClient.clear();
      // Hard-navigate to /login so there is no stale-session window between
      // the cache clear and the router re-rendering. Using window.location
      // ensures a clean React re-mount — no stale state from the previous session.
      window.location.href = '/login';
    },
  });
}
