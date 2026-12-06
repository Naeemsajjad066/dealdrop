import {
  createContext,
  useContext,
  useEffect,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { onUnauthorized } from '@/api/http';
import { queryClient } from '@/app/queryClient';
import { authKeys } from './keys';
import { useMe } from './hooks';
import type { components } from '@/api/schema';

type User = components['schemas']['User'];

type SessionStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface SessionContextValue {
  user: User | null;
  status: SessionStatus;
}

const SessionContext = createContext<SessionContextValue>({
  user: null,
  status: 'loading',
});

export function useSession(): SessionContextValue {
  return useContext(SessionContext);
}

interface SessionProviderProps {
  children: ReactNode;
}

export function SessionProvider({ children }: SessionProviderProps) {
  const navigate = useNavigate();
  const { data, status: queryStatus } = useMe();

  // Register the global 401 handler once.
  // Fires when ANY authenticated request returns 401 (session expired / deactivated).
  // Does NOT fire for /auth/me or /auth/login — those skip the handler at the call site.
  useEffect(() => {
    const unregister = onUnauthorized(() => {
      // Don't redirect if already on the login page — avoids any residual loop
      if (window.location.pathname === '/login') return;

      queryClient.removeQueries({ queryKey: authKeys.me });
      queryClient.clear();
      toast.error('Your session ended. Please sign in again.');
      navigate('/login', { replace: true });
    });
    return unregister;
  }, [navigate]);

  const user = data?.user ?? null;

  let status: SessionStatus;
  if (queryStatus === 'pending') {
    status = 'loading';
  } else if (queryStatus === 'success' && user) {
    status = 'authenticated';
  } else {
    // 'error' (network/401) or 'success' with no user → unauthenticated
    status = 'unauthenticated';
  }

  // Full-page loading state while bootstrapping (FE-GUARD-1)
  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg">
        <div className="w-6 h-6 border-2 border-border border-t-ink rounded-full animate-spin" aria-label="Loading" />
      </div>
    );
  }

  return (
    <SessionContext.Provider value={{ user, status }}>
      {children}
    </SessionContext.Provider>
  );
}
