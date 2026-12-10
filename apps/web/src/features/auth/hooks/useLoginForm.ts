import { startTransition, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { STAFF_ROLES } from '@/constants/app.constants';
import { AUTH_ERROR_CODES, AUTH_MESSAGES } from '@/constants/auth.constants';
import { ROUTES } from '@/constants/routes.constants';
import { useCountdown } from '@/hooks/useCountdown';
import { getErrorMessage, isErrorCode } from '@/lib/errors';
import { landingForRole } from '../guards';
import { useLoginMutation } from '../hooks';
import { loginSchema, type LoginInput } from '../schemas';

/**
 * Encapsulates login form state, rate-limit countdown, and post-login redirect logic.
 */
export function useLoginForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = new URLSearchParams(location.search).get('returnTo');

  const { mutate, isPending } = useLoginMutation();
  const [formError, setFormError] = useState<string | null>(null);
  const [retryAfterTarget, setRetryAfterTarget] = useState<string | null>(null);

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  const rateLimitCountdown = useCountdown(retryAfterTarget);
  const isRateLimited = retryAfterTarget !== null && !rateLimitCountdown.isDone;

  function onSubmit(data: LoginInput) {
    setFormError(null);
    setRetryAfterTarget(null);

    mutate(data, {
      onSuccess: (result) => {
        const role = result.user.role;
        const isStaffPath = returnTo?.startsWith(ROUTES.STAFF_ROOT);
        const isStaffUser = STAFF_ROLES.includes(role);

        const target =
          returnTo && returnTo.startsWith('/') && !(isStaffPath && !isStaffUser)
            ? returnTo
            : landingForRole(role);

        // Wrap in startTransition so the cache update from setQueryData
        // propagates to useMe before the router re-renders the new route
        startTransition(() => {
          navigate(target, { replace: true });
        });
      },
      onError: (err) => {
        if (isErrorCode(err, AUTH_ERROR_CODES.RATE_LIMITED)) {
          const retryAfterSec = (err as { retryAfter?: number }).retryAfter;
          if (retryAfterSec) {
            setRetryAfterTarget(new Date(Date.now() + retryAfterSec * 1000).toISOString());
          }
        }
        if (isErrorCode(err, AUTH_ERROR_CODES.FORBIDDEN)) {
          setFormError(AUTH_MESSAGES.ACCOUNT_DEACTIVATED);
          return;
        }
        setFormError(getErrorMessage(err));
      },
    });
  }

  function handleDemoFill(email: string, password: string) {
    form.setValue('email', email);
    form.setValue('password', password);
  }

  return {
    ...form,
    isPending,
    formError,
    isRateLimited,
    rateLimitCountdown,
    handleDemoFill,
    submitHandler: form.handleSubmit(onSubmit),
  };
}
