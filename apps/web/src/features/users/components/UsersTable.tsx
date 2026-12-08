/**
 * Users table with inline role select and deactivate/reactivate actions.
 * Self-protection: signed-in admin's row has role and activation controls disabled.
 * modules.md 11.3 steps 3–7 · requirements.md 7.12
 *
 * Design decisions:
 *  - Role renders as a badge; clicking it opens an inline select (not a permanent open input)
 *  - Role change requires confirmation — dialog states exactly who and to what role
 *  - Deactivate is a "..." actions menu item, not a prominent button on every row
 *  - Status badge has a dot indicator for Active state
 */
import { useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from '@/components/ui/select';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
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

interface PendingRoleChange {
  user: User;
  newRole: UserRole;
}

export function UsersTable({ users, currentUser, loading }: UsersTableProps) {
  const { mutate: updateUser, isPending } = useUpdateUserMutation();

  const [deactivateTarget,  setDeactivateTarget]  = useState<User | null>(null);
  const [editingRoleId,     setEditingRoleId]      = useState<string | null>(null);
  const [pendingRoleChange, setPendingRoleChange]  = useState<PendingRoleChange | null>(null);

  function handleRoleSelect(user: User, role: UserRole) {
    // If the role hasn't changed, just close the select
    if (role === user.role) {
      setEditingRoleId(null);
      return;
    }
    // Stage the change for confirmation
    setEditingRoleId(null);
    setPendingRoleChange({ user, newRole: role });
  }

  function confirmRoleChange() {
    if (!pendingRoleChange) return;
    updateUser(
      { id: pendingRoleChange.user.id, input: { role: pendingRoleChange.newRole } },
      { onSuccess: () => setPendingRoleChange(null) },
    );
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
        <div className="flex flex-col min-w-0 py-0.5">
          <span className="text-sm font-semibold text-text truncate">{u.name}</span>
          <span className="text-xs text-text-subtle truncate mt-0.5">{u.email}</span>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      cell: (u) => {
        const isSelf = u.id === currentUser.id;

        // Self row — static badge, no editing
        if (isSelf) {
          return <Badge variant={ROLE_BADGE[u.role]}>{ROLE_LABELS[u.role]}</Badge>;
        }

        // Editing mode — inline select
        if (editingRoleId === u.id) {
          return (
            <Select
              value={u.role}
              onValueChange={(v) => handleRoleSelect(u, v as UserRole)}
              disabled={isPending}
              open
              onOpenChange={(open) => { if (!open) setEditingRoleId(null); }}
            >
              <SelectTrigger className="h-7 text-xs w-36" autoFocus>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CUSTOMER">Customer</SelectItem>
                <SelectItem value="DEAL_MANAGER">Deal Manager</SelectItem>
                <SelectItem value="ADMIN">Admin</SelectItem>
              </SelectContent>
            </Select>
          );
        }

        // Default — badge, click to edit
        return (
          <button
            type="button"
            onClick={() => setEditingRoleId(u.id)}
            className="focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 rounded"
            title="Click to change role"
          >
            <Badge
              variant={ROLE_BADGE[u.role]}
              className="cursor-pointer hover:opacity-80 transition-opacity"
            >
              {ROLE_LABELS[u.role]}
            </Badge>
          </button>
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
              className="text-xs text-text-subtle cursor-not-allowed select-none"
              title="You cannot modify your own account"
            >
              —
            </span>
          );
        }

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 text-text-muted hover:text-text"
                aria-label="User actions"
                disabled={isPending}
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem
                onClick={() => setEditingRoleId(u.id)}
                className="text-sm"
              >
                Change role
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setDeactivateTarget(u)}
                className={u.isActive ? 'text-danger focus:text-danger text-sm' : 'text-sm'}
              >
                {u.isActive ? 'Deactivate' : 'Reactivate'}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
      className: 'w-12',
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

      {/* Role change confirmation */}
      <ConfirmDialog
        open={pendingRoleChange !== null}
        onOpenChange={(open) => { if (!open) setPendingRoleChange(null); }}
        title="Change role?"
        description={
          pendingRoleChange
            ? `${pendingRoleChange.user.name} will be changed from ${ROLE_LABELS[pendingRoleChange.user.role]} to ${ROLE_LABELS[pendingRoleChange.newRole]}. This takes effect immediately.`
            : undefined
        }
        confirmLabel="Change role"
        variant="primary"
        loading={isPending}
        onConfirm={confirmRoleChange}
      />

      {/* Deactivate / reactivate confirmation */}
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
