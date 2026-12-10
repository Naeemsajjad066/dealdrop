import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { AuthLayout } from '@/app/layouts/AuthLayout';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ROUTES } from '@/constants/routes.constants';
import { AuthFormField } from '../components/AuthFormField';
import { DemoAccounts } from '../components/DemoAccounts';
import { useLoginForm } from '../hooks/useLoginForm';

export function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    formState: { errors },
    isPending,
    formError,
    isRateLimited,
    rateLimitCountdown,
    handleDemoFill,
    submitHandler,
  } = useLoginForm();

  return (
    <AuthLayout>
      <form onSubmit={submitHandler} noValidate className="flex flex-col gap-5">
        <div>
          <h1 className="text-2xl font-semibold text-navy-700 leading-[1.2] tracking-[-0.02em]">
            Sign in
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Don't have an account?{' '}
            <Link to={ROUTES.REGISTER} className="text-accent-ink hover:underline">
              Register
            </Link>
          </p>
        </div>

        {formError && (
          <Alert variant={isRateLimited ? 'warning' : 'danger'}>
            <AlertDescription>
              {formError}
              {isRateLimited && !rateLimitCountdown.isDone && (
                <span className="ml-1 tabular">
                  ({rateLimitCountdown.minutes}:
                  {String(rateLimitCountdown.seconds).padStart(2, '0')})
                </span>
              )}
            </AlertDescription>
          </Alert>
        )}

        <AuthFormField id="email" label="Email" errorMessage={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            error={!!errors.email}
            aria-describedby={errors.email ? 'email-error' : undefined}
            {...register('email')}
          />
        </AuthFormField>

        <AuthFormField id="password" label="Password" errorMessage={errors.password?.message}>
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
              className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-navy-700 transition-colors duration-[var(--duration-fast)]"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </AuthFormField>

        <Button
          type="submit"
          variant="secondary"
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
