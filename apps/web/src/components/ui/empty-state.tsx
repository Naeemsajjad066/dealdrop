import { type ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-start py-10', className)}>
      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-semibold text-navy-700">{title}</p>
        {description && (
          <p className="text-sm text-ink-muted leading-5 max-w-[60ch]">{description}</p>
        )}
      </div>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export { EmptyState };
