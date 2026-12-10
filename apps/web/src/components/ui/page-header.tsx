import { type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/cn';

interface PageHeaderProps {
  title: string;
  description?: string;
  action?: ReactNode;
  backLink?: { href: string; label: string };
  className?: string;
}

function PageHeader({ title, description, action, backLink, className }: PageHeaderProps) {
  return (
    <div className={cn('flex items-start justify-between gap-4', className)}>
      <div className="flex flex-col gap-1 min-w-0">
        {backLink && (
          <Link
            to={backLink.href}
            className={cn(
              'inline-flex items-center gap-1.5 text-xs text-ink-muted w-fit mb-0.5',
              'transition-colors duration-[var(--duration-fast)] hover:text-navy-700',
            )}
          >
            <ArrowLeft className="h-3 w-3" />
            {backLink.label}
          </Link>
        )}
        <h1 className="text-2xl font-semibold text-text-strong leading-[1.2] tracking-[-0.02em]">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-text-secondary leading-5 max-w-[70ch]">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0 pt-0.5">{action}</div>}
    </div>
  );
}

export { PageHeader };
