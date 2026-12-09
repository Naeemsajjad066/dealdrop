import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ROLE_OPTIONS } from '@/constants/users.constants';
import { cn } from '@/lib/cn';
import type { UserRole } from '@/lib/status';
import type { User } from '../api';

interface UserRoleDialogProps {
  user: User | null;
  selectedRole: UserRole;
  isPending: boolean;
  onSelectRole: (role: UserRole) => void;
  onClose: () => void;
  onConfirm: () => void;
}

export function UserRoleDialog({
  user,
  selectedRole,
  isPending,
  onSelectRole,
  onClose,
  onConfirm,
}: UserRoleDialogProps) {
  return (
    <Dialog
      open={user !== null}
      onOpenChange={(open) => {
        if (!open && !isPending) onClose();
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Change role</DialogTitle>
          <DialogDescription>
            {user ? (
              <>
                Update role for <strong>{user.name}</strong> ({user.email}). Changes take effect
                immediately on active sessions.
              </>
            ) : null}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2" role="radiogroup" aria-label="Select new role">
          {ROLE_OPTIONS.map((opt) => {
            const checked = selectedRole === opt.value;
            const isCurrent = user?.role === opt.value;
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
                  onChange={() => onSelectRole(opt.value)}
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
            onClick={onClose}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={onConfirm}
            loading={isPending}
            disabled={isPending || !user || selectedRole === user.role}
          >
            Change role
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
