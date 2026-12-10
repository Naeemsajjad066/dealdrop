/**
 * Users table (md+) and compact mobile cards (<md).
 * Self-protection: signed-in admin's row is marked "You" with controls disabled.
 */
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/ui/empty-state';
import { ROLES } from '@/constants/app.constants';
import { useIsDesktop } from '@/hooks/useIsDesktop';
import { cn } from '@/lib/cn';
import { ROLE_BADGE, ROLE_LABELS, type UserRole } from '@/lib/status';
import { formatShortDate } from '@/utils/date';
import type { User } from '../api';
import { useUpdateUserMutation } from '../hooks';
import type { UserSortBy, UserSortDir } from '../keys';
import { DeactivateDialog } from './DeactivateDialog';
import { UserMobileCard, UserMobileSkeleton } from './UserMobileCard';
import { UserRoleDialog } from './UserRoleDialog';
import { UserStatusTag } from './UserStatusTag';

interface UsersTableProps {
  users: User[];
  currentUser: User;
  loading?: boolean;
  sortBy?: UserSortBy;
  sortDir?: UserSortDir;
  onSortChange?: (sortBy: UserSortBy) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
}

export function UsersTable({
  users,
  currentUser,
  loading,
  sortBy,
  sortDir,
  onSortChange,
  emptyTitle = 'No users found.',
  emptyDescription,
  emptyAction,
}: UsersTableProps) {
  const isDesktop = useIsDesktop();
  const { mutate: updateUser, isPending } = useUpdateUserMutation();

  const [deactivateTarget, setDeactivateTarget] = useState<User | null>(null);
  const [roleTarget, setRoleTarget] = useState<User | null>(null);
  const [selectedRole, setSelectedRole] = useState<UserRole>(ROLES.DEAL_MANAGER);

  const openRoleDialog = useCallback((user: User) => {
    setRoleTarget(user);
    setSelectedRole(user.role);
  }, []);

  function confirmRoleChange() {
    if (!roleTarget || selectedRole === roleTarget.role) return;
    updateUser(
      { id: roleTarget.id, input: { role: selectedRole } },
      { onSuccess: () => setRoleTarget(null) },
    );
  }

  function handleToggleActive(user: User) {
    updateUser(
      { id: user.id, input: { isActive: !user.isActive } },
      { onSuccess: () => setDeactivateTarget(null) },
    );
  }

  const renderRoleControl = useCallback(
    (u: User) => {
      const isSelf = u.id === currentUser.id;
      const badge = (interactive: boolean) => (
        <Badge
          variant={ROLE_BADGE[u.role]}
          className={cn(
            'border border-border/60',
            interactive && 'cursor-pointer hover:opacity-85 transition-opacity',
          )}
        >
          {ROLE_LABELS[u.role]}
        </Badge>
      );

      if (isSelf) return badge(false);

      return (
        <button
          type="button"
          onClick={() => openRoleDialog(u)}
          className="focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 rounded"
          title="Click to change role"
        >
          {badge(true)}
        </button>
      );
    },
    [currentUser.id, openRoleDialog],
  );

  const renderActionsMenu = useCallback(
    (u: User) => {
      if (u.id === currentUser.id) {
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
              className="h-8 w-8 p-0 text-text-muted hover:text-text"
              aria-label={`Actions for ${u.name}`}
              disabled={isPending}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onClick={() => openRoleDialog(u)} className="text-sm">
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
    [currentUser.id, isPending, openRoleDialog],
  );

  const columns: Column<User>[] = useMemo(
    () => [
      {
        key: 'name',
        header: 'Name and email',
        sortKey: 'name',
        cell: (u) => {
          const isSelf = u.id === currentUser.id;
          return (
            <div className="flex flex-col min-w-0 py-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-semibold text-text truncate">{u.name}</span>
                {isSelf && (
                  <span className="inline-flex items-center px-1.5 py-px rounded bg-surface-inset border border-border/70 text-[11px] font-medium text-text shrink-0">
                    You
                  </span>
                )}
              </div>
              <span className="text-xs text-text-subtle truncate mt-0.5">{u.email}</span>
            </div>
          );
        },
      },
      {
        key: 'role',
        header: 'Role',
        cell: (u) => renderRoleControl(u),
      },
      {
        key: 'status',
        header: 'Status',
        cell: (u) => <UserStatusTag isActive={u.isActive} />,
      },
      {
        key: 'created',
        header: 'Created',
        sortKey: 'createdAt',
        cell: (u) => (
          <span className="text-xs text-text-muted tabular whitespace-nowrap">
            {formatShortDate(u.createdAt)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Actions',
        headerClassName: 'text-right',
        className: 'w-16 text-right',
        cell: (u) => <div className="flex justify-end">{renderActionsMenu(u)}</div>,
      },
    ],
    [currentUser.id, renderActionsMenu, renderRoleControl],
  );

  return (
    <>
      {isDesktop ? (
        <DataTable
          columns={columns}
          data={users}
          getRowKey={(u) => u.id}
          loading={loading}
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
          emptyAction={emptyAction}
          sortBy={sortBy}
          sortDir={sortDir}
          onSortChange={onSortChange ? (key) => onSortChange(key as UserSortBy) : undefined}
          skeletonRows={5}
        />
      ) : (
        <div className="flex flex-col gap-3">
          {loading ? (
            <UserMobileSkeleton />
          ) : users.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface px-4 py-10 flex flex-col items-center text-center">
              <EmptyState
                title={emptyTitle}
                description={emptyDescription}
                action={emptyAction}
                className="items-center text-center py-0"
              />
            </div>
          ) : (
            users.map((u) => (
              <UserMobileCard
                key={u.id}
                user={u}
                isSelf={u.id === currentUser.id}
                roleControl={renderRoleControl(u)}
                actionsMenu={renderActionsMenu(u)}
              />
            ))
          )}
        </div>
      )}

      <UserRoleDialog
        user={roleTarget}
        selectedRole={selectedRole}
        isPending={isPending}
        onSelectRole={setSelectedRole}
        onClose={() => setRoleTarget(null)}
        onConfirm={confirmRoleChange}
      />

      {deactivateTarget && (
        <DeactivateDialog
          open={true}
          onOpenChange={(open) => {
            if (!open) setDeactivateTarget(null);
          }}
          onConfirm={() => handleToggleActive(deactivateTarget)}
          loading={isPending}
          userName={deactivateTarget.name}
          isActive={deactivateTarget.isActive}
        />
      )}
    </>
  );
}
