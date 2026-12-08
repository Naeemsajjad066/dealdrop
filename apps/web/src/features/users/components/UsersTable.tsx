/**
 * Users table (md+) and compact mobile cards (<md).
 * Self-protection: signed-in admin's row is marked "You" with controls disabled.
 */
import { type ReactNode, useEffect, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import {
Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { UserStatusTag } from './UserStatusTag';
import { DeactivateDialog } from './DeactivateDialog';
import { useUpdateUserMutation } from '../hooks';
import { ROLE_LABELS, ROLE_BADGE } from '@/lib/status';
import { cn } from '@/lib/cn';
import type { User } from '../api';
import type { UserSortBy, UserSortDir } from '../keys';
import type { components } from '@/api/schema';

type UserRole = components['schemas']['User']['role'];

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

  const ROLE_OPTIONS: { value: UserRole; label: string; hint: string }[] = [
  {
  value: 'DEAL_MANAGER',
  label: 'Manager',
  hint: 'Can create and manage their own deals and view reservations on them.',
  },
  {
  value: 'ADMIN',
  label: 'Admin',
  hint: 'Full access to all deals, reservations, stock adjustments, and user accounts.',
  },
  {
  value: 'CUSTOMER',
  label: 'Customer',
  hint: 'Standard customer access only; loses all staff console permissions.',
  },
  ];

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true,
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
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
  const [selectedRole, setSelectedRole] = useState<UserRole>('DEAL_MANAGER');

    function openRoleDialog(user: User) {
      setRoleTarget(user);
      setSelectedRole(user.role);
    }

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

    function renderRoleBadge(u: User, interactive: boolean) {
      return (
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
    }

    function renderRoleControl(u: User) {
      const isSelf = u.id === currentUser.id;
      if (isSelf) {
        return renderRoleBadge(u, false);
      }

      return (
        <button
          type="button"
          onClick={() => openRoleDialog(u)}
          className="focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 rounded"
          title="Click to change role"
        >
          {renderRoleBadge(u, true)}
        </button>
      );
    }

    function renderActionsMenu(u: User) {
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
              className="h-8 w-8 p-0 text-text-muted hover:text-text"
              aria-label={`Actions for ${u.name}`}
              disabled={isPending}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem
              onClick={() => openRoleDialog(u)}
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
    }

    const columns: Column<User>[] = [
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
    ];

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
                      Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="rounded-lg border border-border bg-surface p-4 flex flex-col gap-3">
                          <Skeleton className="h-4 w-1/2" />
                          <Skeleton className="h-3 w-2/3" />
                          <div className="flex justify-between pt-2">
                            <Skeleton className="h-5 w-16" />
                            <Skeleton className="h-5 w-16" />
                          </div>
                        </div>
                      ))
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
            users.map((u) => {
              const isSelf = u.id === currentUser.id;
                            return (
                            <article
                              key={u.id}
                              className="rounded-lg border border-border bg-surface p-3.5 flex flex-col gap-3"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="text-sm font-semibold text-text truncate">{u.name}</span>
                                    {isSelf && (
                                      <span className="inline-flex items-center px-1.5 py-px rounded bg-surface-inset border border-border/70 text-[11px] font-medium text-text shrink-0">
                                        You
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-text-subtle truncate mt-0.5">{u.email}</p>
                                </div>
                                {renderActionsMenu(u)}
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border/70">
                                <div className="flex items-center gap-2">
                                  {renderRoleControl(u)}
                                  <UserStatusTag isActive={u.isActive} />
                                </div>
                                <span className="text-xs text-text-muted tabular shrink-0">
                                  {formatShortDate(u.createdAt)}
                                </span>
                              </div>
                    </article>
                    );
            })
          )}
                  </div>
      )}

                    {/* Role change dialog — names user, selects new role, explains immediate effect */}
      <Dialog
                    open={roleTarget !== null}
                    onOpenChange={(open) => {
                      if (!open && !isPending) setRoleTarget(null);
                    }}
      >
                  <DialogContent className="max-w-md">
                    <DialogHeader>
                      <DialogTitle>Change role</DialogTitle>
                      <DialogDescription>
                        {roleTarget ? (
                          <>
                            Update role for <strong>{roleTarget.name}</strong> ({roleTarget.email}). Changes
                            take effect immediately on active sessions.
                          </>
                        ) : null}
                      </DialogDescription>
                    </DialogHeader>

                    <div className="flex flex-col gap-2" role="radiogroup" aria-label="Select new role">
                      {ROLE_OPTIONS.map((opt) => {
                        const checked = selectedRole === opt.value;
                        const isCurrent = roleTarget?.role === opt.value;
                        return (
                          <label
                            key={opt.value}
                            className={cn(
                              'flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors',
                              checked
                                ? 'border-ink bg-surface-subtle/60'
                                : 'border-border hover:border-border-strong',
                            )}
                          >
                            <input
                              type="radio"
                              name="user-role"
                              value={opt.value}
                              checked={checked}
                              onChange={() => setSelectedRole(opt.value)}
                              disabled={isPending}
                              className="mt-0.5 accent-[var(--accent)]"
                            />
                            <div className="flex flex-col gap-0.5 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium text-text">{opt.label}</span>
                                {isCurrent && (
                                  <span className="text-[11px] text-text-subtle">(Current)</span>
                                )}
                              </div>
                              <span className="text-xs text-text-muted leading-snug">{opt.hint}</span>
                            </div>
                          </label>
                        );
                      })}
                    </div>

                    <DialogFooter>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setRoleTarget(null)}
                        disabled={isPending}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={confirmRoleChange}
                        loading={isPending}
                        disabled={isPending || !roleTarget || selectedRole === roleTarget.role}
                      >
                        Change role
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                {/* Deactivate / reactivate confirmation */}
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
