import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AUTH_ERROR_CODES, AUTH_MESSAGES } from '@/constants/auth.constants';
import { ROUTES } from '@/constants/routes.constants';
import { getErrorMessage, isErrorCode } from '@/lib/errors';
import { useRegisterMutation } from '../hooks';
import { registerSchema, type RegisterInput } from '../schemas';

/**
 * Encapsulates registration form state, conflict error handling, and redirect on success.
 */
export function useRegisterForm() {
  const navigate = useNavigate();
  const { mutate, isPending } = useRegisterMutation();
  const [formError, setFormError] = useState<string | null>(null);

  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
  });

  function onSubmit(data: RegisterInput) {
    setFormError(null);
    mutate(
      { name: data.name, email: data.email, password: data.password },
      {
        onSuccess: () => {
          navigate(ROUTES.HOME, { replace: true });
        },
        onError: (err) => {
          if (isErrorCode(err, AUTH_ERROR_CODES.CONFLICT)) {
            form.setError('email', { message: AUTH_MESSAGES.EMAIL_ALREADY_REGISTERED });
          } else {
            setFormError(getErrorMessage(err));
          }
        },
      },
    );
  }

  return {
    ...form,
    isPending,
    formError,
    submitHandler: form.handleSubmit(onSubmit),
  };
}
