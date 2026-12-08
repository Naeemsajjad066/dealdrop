import { useState, startTransition } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { AuthLayout } from '@/app/layouts/AuthLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useLoginMutation } from '../hooks';
import { loginSchema, type LoginInput } from '../schemas';
import { landingForRole } from '../guards';
import { DemoAccounts } from '../components/DemoAccounts';
import { getErrorMessage, isErrorCode } from '@/lib/errors';
import { useCountdown } from '@/hooks/useCountdown';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const returnTo = params.get('returnTo');

  const { mutate, isPending } = useLoginMutation();
  const [formError, setFormError] = useState<string | null>(null);
  const [retryAfterTarget, setRetryAfterTarget] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<LoginInput>({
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
        const isStaffPath = returnTo?.startsWith('/staff');
        const isStaffUser = role === 'ADMIN' || role === 'DEAL_MANAGER';

        let target: string;
        if (returnTo && returnTo.startsWith('/') && !(isStaffPath && !isStaffUser)) {
          target = returnTo;
        } else {
          target = landingForRole(role);
        }
        // Wrap in startTransition so the cache update from setQueryData
        // propagates to useMe before the router re-renders the new route
        startTransition(() => {
          navigate(target, { replace: true });
        });
      },
      onError: (err) => {
        if (isErrorCode(err, 'RATE_LIMITED')) {
          const retryAfterSec = (err as { retryAfter?: number }).retryAfter;
          if (retryAfterSec) {
            setRetryAfterTarget(new Date(Date.now() + retryAfterSec * 1000).toISOString());
          }
        }
        // FORBIDDEN on login means the account has been deactivated — give a
        // specific message instead of the generic "no permission" fallback.
        if (isErrorCode(err, 'FORBIDDEN')) {
          setFormError('Your account has been deactivated. Contact your administrator.');
          return;
        }
        setFormError(getErrorMessage(err));
      },
    });
  }

  function handleDemoFill(email: string, password: string) {
    setValue('email', email);
    setValue('password', password);
  }

  return (
    <AuthLayout>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-5">
        <div>
          <h1 className="text-2xl font-semibold text-text leading-[30px] tracking-[-0.01em]">Sign in</h1>
          <p className="mt-1 text-sm text-text-muted">
            Don't have an account?{' '}
            <Link to="/register" className="text-accent hover:underline">Register</Link>
          </p>
        </div>

        {formError && (
          <Alert variant={isRateLimited ? 'warning' : 'danger'}>
            <AlertDescription>
              {formError}
              {isRateLimited && !rateLimitCountdown.isDone && (
                <span className="ml-1 tabular">
                  ({rateLimitCountdown.minutes}:{String(rateLimitCountdown.seconds).padStart(2, '0')})
                </span>
              )}
            </AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email" required>Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            error={!!errors.email}
            aria-describedby={errors.email ? 'email-error' : undefined}
            {...register('email')}
          />
          {errors.email && (
            <p id="email-error" className="text-xs text-danger" role="alert">{errors.email.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password" required>Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              error={!!errors.password}
              aria-describedby={errors.password ? 'password-error' : undefined}
              className="pr-10"
              {...register('password')}
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-subtle hover:text-text"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && (
            <p id="password-error" className="text-xs text-danger" role="alert">{errors.password.message}</p>
          )}
        </div>

        <Button
          type="submit"
          className="w-full"
          loading={isPending}
          disabled={isRateLimited}
        >
          Sign in
        </Button>
      </form>

      <DemoAccounts onFill={handleDemoFill} />
    </AuthLayout>
  );
}
