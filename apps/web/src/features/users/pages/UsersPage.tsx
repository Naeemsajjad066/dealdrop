/**
 * Admin: Users — /staff/users
 * requirements.md 7.12 · modules.md 11.3 steps 3–8
 *
 * Table with role select, deactivate/reactivate, search, role filter.
 * "Create staff" opens CreateStaffDialog.
 * Self-protection: own row controls are disabled.
 */
import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/ui/page-header';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from '@/components/ui/select';
import { UsersTable } from '../components/UsersTable';
import { CreateStaffDialog } from '../components/CreateStaffDialog';
import { useUsers } from '../hooks';
import { useSession } from '@/features/auth/session';
import type { components } from '@/api/schema';

type UserRole = components['schemas']['User']['role'] | 'all';

export function UsersPage() {
  const { user: currentUser } = useSession();
  const { data, isLoading, isError, error, refetch } = useUsers();

  const [createOpen, setCreateOpen] = useState(false);
  const [search,     setSearch]     = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole>('all');

  const users = useMemo(() => {
    let list = data?.users ?? [];

    if (roleFilter !== 'all') {
      list = list.filter((u) => u.role === roleFilter);
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q),
      );
    }

    return list;
  }, [data?.users, roleFilter, search]);

  if (!currentUser) return null;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Users"
        description="Manage staff accounts and access."
        action={
          <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
            Create staff account
          </Button>
        }
      />

      {/* Filter row */}
      <div className="flex items-center gap-3">
        <Input
          type="search"
          placeholder="Search by name or email…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-56 h-8 text-xs"
        />

        <Select
          value={roleFilter}
          onValueChange={(v) => setRoleFilter(v as UserRole)}
        >
          <SelectTrigger className="h-8 text-xs w-36">
            <SelectValue placeholder="All roles" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            <SelectItem value="CUSTOMER">Customer</SelectItem>
            <SelectItem value="DEAL_MANAGER">Deal Manager</SelectItem>
            <SelectItem value="ADMIN">Admin</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} className="py-8" />
      ) : (
        <UsersTable users={users} currentUser={currentUser} loading={isLoading} />
      )}

      <CreateStaffDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
