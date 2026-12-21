/**
 * Global SSE bridge.
 *
 * Mounted once inside SessionProvider. Opens the user-scoped SSE connection
 * (`dd:reservation:<userId>` channel) whenever the user is authenticated and
 * closes it on logout. Deal-scoped subscriptions are opened additionally by the
 * deal list / detail hooks via their own `useSSE({ dealIds })` calls.
 */
import { useSession } from '@/features/auth/session';
import { useSSE } from '@/hooks/useSSE';

export function SSEBridge() {
  const { status } = useSession();
  useSSE({ enabled: status === 'authenticated' });
  return null;
}
