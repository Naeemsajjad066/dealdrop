import { type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Button } from './button';
import { getErrorMessage } from '@/lib/errors';

interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  className?: string;
  children?: ReactNode;
}

function ErrorState({ error, onRetry, className, children }: ErrorStateProps) {
  const message = getErrorMessage(error);
  return (
    <div className={cn('flex flex-col items-start gap-3 py-12', className)}>
      <p className="text-sm font-semibold text-navy-700">Something went wrong</p>
      <p className="text-sm text-ink-muted leading-5 max-w-[60ch]">{message}</p>
      {children}
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export { ErrorState };
