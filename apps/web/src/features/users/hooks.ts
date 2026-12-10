/**
 * User management hooks.
 * modules.md 11.3 steps 2–6
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { listUsers, createUser, updateUser } from './api';
import { userKeys, type UsersListFilters } from './keys';
import { getErrorMessage, isErrorCode } from '@/lib/errors';
import type { CreateUserInput, UpdateUserInput } from './api';

  export function useUsers(filters: UsersListFilters = {}) {
    return useQuery({
      queryKey: userKeys.list(filters),
      queryFn: () => listUsers(filters),
      placeholderData: keepPreviousData,
    });
  }

  export function useCreateUserMutation(options?: { onSuccess?: () => void }) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: CreateUserInput) => createUser(input),
      onSuccess: () => {
        void qc.invalidateQueries({ queryKey: userKeys.all });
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
        onSuccess: (_data, variables) => {
          void qc.invalidateQueries({ queryKey: userKeys.all });
          if (variables.input.role !== undefined) {
            toast.success('User role updated.');
          } else if (variables.input.isActive === false) {
            toast.success('Account deactivated.');
          } else if (variables.input.isActive === true) {
            toast.success('Account reactivated.');
          } else {
            toast.success('Account updated.');
          }
          options?.onSuccess?.();
        },
          onError: (err: unknown) => {
            toast.error(getErrorMessage(err));
          },
  });
  }
