/**
 * Dialog for creating a staff (ADMIN or DEAL_MANAGER) account.
 * Handles 409 CONFLICT as a field-level email error.
 * modules.md 11.3 step 4 · requirements.md 7.12
 */
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { createStaffSchema, type CreateStaffValues } from '../schemas';
import { useCreateUserMutation } from '../hooks';
import { isErrorCode } from '@/lib/errors';

interface CreateStaffDialogProps {
  open:         boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateStaffDialog({ open, onOpenChange }: CreateStaffDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null);

  const { mutate: create, isPending } = useCreateUserMutation({
    onSuccess: () => {
      onOpenChange(false);
      reset();
      setServerError(null);
    },
  });

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    watch,
    formState: { errors },
    setError,
  } = useForm<CreateStaffValues>({
    resolver: zodResolver(createStaffSchema),
    defaultValues: {
      role: 'DEAL_MANAGER',
    },
  });

  const role = watch('role');

  function onSubmit(values: CreateStaffValues) {
    setServerError(null);
    create(values, {
      onError: (err) => {
        if (isErrorCode(err, 'CONFLICT')) {
          setError('email', { message: 'That email is already registered.' });
        } else {
          setServerError((err as Error).message ?? 'Something went wrong.');
        }
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Create staff account</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4 py-2">
          {/* Name */}
          <Field label="Name" error={errors.name?.message}>
            <Input id="name" error={!!errors.name} {...register('name')} />
          </Field>

          {/* Email */}
          <Field label="Email" error={errors.email?.message}>
            <Input id="email" type="email" error={!!errors.email} {...register('email')} />
          </Field>

          {/* Password */}
          <Field label="Password" error={errors.password?.message}>
            <Input id="password" type="password" error={!!errors.password} {...register('password')} />
          </Field>

          {/* Role */}
          <Field label="Role" error={errors.role?.message}>
            <Select value={role} onValueChange={(v) => setValue('role', v as 'ADMIN' | 'DEAL_MANAGER')}>
              <SelectTrigger error={!!errors.role}>
                <SelectValue placeholder="Select a role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="DEAL_MANAGER">Deal Manager</SelectItem>
                <SelectItem value="ADMIN">Admin</SelectItem>
              </SelectContent>
            </Select>
          </Field>

          {serverError && (
            <Alert variant="danger">
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => { onOpenChange(false); reset(); setServerError(null); }}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" loading={isPending} disabled={isPending}>
              Create account
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-text">{label}</label>
      {children}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
