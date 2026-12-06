import { QueryClient } from '@tanstack/react-query';
import { isApiError } from '@/api/http';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: (failureCount, error) => {
        // No retry on 4xx errors — these won't self-heal with a retry
        if (isApiError(error) && error.status >= 400 && error.status < 500) {
          return false;
        }
        // One retry on network/5xx
        return failureCount < 1;
      },
      refetchOnWindowFocus: true,
    },
    mutations: {
      // Mutations never auto-retry — idempotency keys handle intentional retries
      retry: false,
    },
  },
});
