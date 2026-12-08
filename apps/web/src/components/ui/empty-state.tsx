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
      {/* Text block — title and description tightly grouped */}
      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-semibold text-text">{title}</p>
        {description && (
          <p className="text-sm text-text-muted leading-5">{description}</p>
        )}
      </div>
      {/* Action — visually separated from the text */}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export { EmptyState };
