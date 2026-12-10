import { Link } from 'react-router-dom';
import { AuthLayout } from '@/app/layouts/AuthLayout';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ROUTES } from '@/constants/routes.constants';
import { AuthFormField } from '../components/AuthFormField';
import { useRegisterForm } from '../hooks/useRegisterForm';

export function RegisterPage() {
  const {
    register,
    formState: { errors },
    isPending,
    formError,
    submitHandler,
  } = useRegisterForm();

  return (
    <AuthLayout>
      <form onSubmit={submitHandler} noValidate className="flex flex-col gap-5">
        <div>
          <h1 className="text-2xl font-semibold text-navy-700 leading-[1.2] tracking-[-0.02em]">
            Create account
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Already have an account?{' '}
            <Link to={ROUTES.LOGIN} className="text-accent-ink hover:underline">
              Sign in
            </Link>
          </p>
        </div>

        {formError && (
          <Alert variant="danger">
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}

        <AuthFormField id="name" label="Full name" errorMessage={errors.name?.message}>
          <Input
            id="name"
            type="text"
            autoComplete="name"
            placeholder="Your name"
            error={!!errors.name}
            aria-describedby={errors.name ? 'name-error' : undefined}
            {...register('name')}
          />
        </AuthFormField>

        <AuthFormField
          id="email"
          label="Email"
          errorId="reg-email-error"
          errorMessage={errors.email?.message}
        >
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            error={!!errors.email}
            aria-describedby={errors.email ? 'reg-email-error' : undefined}
            {...register('email')}
          />
        </AuthFormField>

        <AuthFormField
          id="password"
          label="Password"
          errorId="reg-password-error"
          errorMessage={errors.password?.message}
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            error={!!errors.password}
            aria-describedby={errors.password ? 'reg-password-error' : undefined}
            {...register('password')}
          />
        </AuthFormField>

        <AuthFormField
          id="confirmPassword"
          label="Confirm password"
          errorId="confirm-error"
          errorMessage={errors.confirmPassword?.message}
        >
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder="Repeat password"
            error={!!errors.confirmPassword}
            aria-describedby={errors.confirmPassword ? 'confirm-error' : undefined}
            {...register('confirmPassword')}
          />
        </AuthFormField>

        <Button type="submit" variant="secondary" className="w-full" loading={isPending}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
