import { type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/cn';

interface PageHeaderProps {
  title: string;
  description?: string;
  action?: ReactNode;
  /** Optional back-link rendered above the title — { href, label } */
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
            className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text transition-colors mb-0.5 w-fit"
          >
            <ArrowLeft className="h-3 w-3" />
            {backLink.label}
          </Link>
        )}
        <h1 className="text-2xl font-semibold text-text leading-[30px] tracking-[-0.01em]">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-text-muted leading-5">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0 pt-0.5">{action}</div>}
    </div>
  );
}

export { PageHeader };
