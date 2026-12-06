/**
 * User management hooks.
 * modules.md 11.3 steps 2–6
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { listUsers, createUser, updateUser } from './api';
import { userKeys } from './keys';
import { getErrorMessage, isErrorCode } from '@/lib/errors';
import type { CreateUserInput, UpdateUserInput } from './api';

export function useUsers() {
  return useQuery({
    queryKey: userKeys.list(),
    queryFn:  listUsers,
  });
}

export function useCreateUserMutation(options?: { onSuccess?: () => void }) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateUserInput) => createUser(input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: userKeys.list() });
      toast.success('Staff account created.');
      options?.onSuccess?.();
    },
    onError: (err: unknown) => {
      if (isErrorCode(err, 'CONFLICT')) {
        // Bubble up for field-level handling in the form
        throw err;
      }
      toast.error(getErrorMessage(err));
    },
  });
}

export function useUpdateUserMutation(options?: { onSuccess?: () => void }) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateUserInput }) =>
      updateUser(id, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: userKeys.list() });
      options?.onSuccess?.();
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err));
    },
  });
}
