/**
 * Users table with inline role select and deactivate/reactivate actions.
 * Self-protection: signed-in admin's row has role and activation controls disabled.
 * modules.md 11.3 steps 3–7 · requirements.md 7.12
 */
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from '@/components/ui/select';
import { UserStatusTag } from './UserStatusTag';
import { DeactivateDialog } from './DeactivateDialog';
import { useUpdateUserMutation } from '../hooks';
import { ROLE_LABELS, ROLE_BADGE } from '@/lib/status';
import type { User } from '../api';
import type { components } from '@/api/schema';

type UserRole = components['schemas']['User']['role'];

interface UsersTableProps {
  users:       User[];
  currentUser: User;
  loading?:    boolean;
}

export function UsersTable({ users, currentUser, loading }: UsersTableProps) {
  const { mutate: updateUser, isPending } = useUpdateUserMutation();

  const [deactivateTarget, setDeactivateTarget] = useState<User | null>(null);

  function handleRoleChange(user: User, role: UserRole) {
    updateUser({ id: user.id, input: { role } });
  }

  function handleToggleActive(user: User) {
    updateUser(
      { id: user.id, input: { isActive: !user.isActive } },
      { onSuccess: () => setDeactivateTarget(null) },
    );
  }

  const columns: Column<User>[] = [
    {
      key: 'name',
      header: 'Name',
      cell: (u) => (
        <div className="flex flex-col min-w-0">
          <span className="text-sm font-medium text-text truncate">{u.name}</span>
          <span className="text-xs text-text-subtle truncate">{u.email}</span>
        </div>
      ),
      className: 'max-w-[200px]',
    },
    {
      key: 'role',
      header: 'Role',
      cell: (u) => {
        const isSelf = u.id === currentUser.id;
        if (isSelf) {
          return (
            <Badge variant={ROLE_BADGE[u.role]}>
              {ROLE_LABELS[u.role]}
            </Badge>
          );
        }
        return (
          <Select
            value={u.role}
            onValueChange={(v) => handleRoleChange(u, v as UserRole)}
            disabled={isPending}
          >
            <SelectTrigger className="h-7 text-xs w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="CUSTOMER">Customer</SelectItem>
              <SelectItem value="DEAL_MANAGER">Deal Manager</SelectItem>
              <SelectItem value="ADMIN">Admin</SelectItem>
            </SelectContent>
          </Select>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      cell: (u) => <UserStatusTag isActive={u.isActive} />,
    },
    {
      key: 'created',
      header: 'Created',
      cell: (u) => (
        <span className="text-xs text-text-muted tabular">
          {new Date(u.createdAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      cell: (u) => {
        const isSelf = u.id === currentUser.id;
        if (isSelf) {
          return (
            <span
              className="text-xs text-text-subtle cursor-not-allowed"
              title="You cannot modify your own account"
            >
              —
            </span>
          );
        }
        return (
          <Button
            variant={u.isActive ? 'danger' : 'secondary'}
            size="sm"
            className="h-7 text-xs"
            onClick={() => {
              if (u.isActive) {
                setDeactivateTarget(u);
              } else {
                handleToggleActive(u);
              }
            }}
            disabled={isPending}
          >
            {u.isActive ? 'Deactivate' : 'Reactivate'}
          </Button>
        );
      },
      className: 'w-28',
    },
  ];

  return (
    <>
      <DataTable
        columns={columns}
        data={users}
        getRowKey={(u) => u.id}
        loading={loading}
        emptyTitle="No users found."
        skeletonRows={5}
      />

      {deactivateTarget && (
        <DeactivateDialog
          open={true}
          onOpenChange={(open) => { if (!open) setDeactivateTarget(null); }}
          onConfirm={() => handleToggleActive(deactivateTarget)}
          loading={isPending}
          userName={deactivateTarget.name}
          isActive={deactivateTarget.isActive}
        />
      )}
    </>
  );
}
