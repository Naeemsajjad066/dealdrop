import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';

interface ResourceStateViewProps {
  code?: string;
  title: string;
  description: string;
  actionLabel: string;
  actionTo: string;
  fullPage?: boolean;
  className?: string;
}

/**
 * Shared 404 / 403 / empty-resource state view for both full-page and inline route states.
 */
export function ResourceStateView({
  code,
  title,
  description,
  actionLabel,
  actionTo,
  fullPage = false,
  className,
}: ResourceStateViewProps) {
  return (
    <div
      className={cn(
        fullPage
          ? 'min-h-screen bg-bg flex flex-col items-start justify-center px-6 py-12 max-w-md mx-auto'
          : 'py-16 flex flex-col items-start gap-3',
        className,
      )}
    >
      {code && (
        <p className={cn('text-xs font-medium text-text-muted uppercase tracking-wide', fullPage ? 'mb-3' : 'mb-1')}>
          {code}
        </p>
      )}
      <h1 className={cn(fullPage ? 'text-2xl font-semibold text-text mb-2' : 'text-sm font-medium text-text')}>
        {title}
      </h1>
      <p className={cn('text-sm text-text-muted', fullPage && 'mb-6')}>{description}</p>
      <Link
        to={actionTo}
        className={buttonVariants({
          variant: 'secondary',
          size: fullPage ? 'md' : 'sm',
        })}
      >
        {actionLabel}
      </Link>
    </div>
  );
}
