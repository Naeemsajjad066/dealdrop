import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { formatShortDate } from '@/utils/date';
import type { User } from '../api';
import { UserStatusTag } from './UserStatusTag';

export function UserMobileSkeleton() {
  return (
    <>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="rounded-lg border border-border bg-surface p-4 flex flex-col gap-3">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-2/3" />
          <div className="flex justify-between pt-2">
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-5 w-16" />
          </div>
        </div>
      ))}
    </>
  );
}

export function UserMobileCard({
  user,
  isSelf,
  roleControl,
  actionsMenu,
}: {
  user: User;
  isSelf: boolean;
  roleControl: ReactNode;
  actionsMenu: ReactNode;
}) {
  return (
    <article className="rounded-lg border border-border bg-surface p-3.5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-semibold text-text truncate">{user.name}</span>
            {isSelf && (
              <span className="inline-flex items-center px-1.5 py-px rounded bg-surface-inset border border-border/70 text-[11px] font-medium text-text shrink-0">
                You
              </span>
            )}
          </div>
          <p className="text-xs text-text-subtle truncate mt-0.5">{user.email}</p>
        </div>
        {actionsMenu}
      </div>

      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border/70">
        <div className="flex items-center gap-2">
          {roleControl}
          <UserStatusTag isActive={user.isActive} />
        </div>
        <span className="text-xs text-text-muted tabular shrink-0">
          {formatShortDate(user.createdAt)}
        </span>
      </div>
    </article>
  );
}
