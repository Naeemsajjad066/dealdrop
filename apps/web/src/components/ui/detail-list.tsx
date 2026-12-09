import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface SectionHeadingProps {
  children: ReactNode;
  className?: string;
}

/**
 * Shared uppercase section heading with a strong bottom rule.
 * Used in detail panels and modal detail views.
 */
function SectionHeading({ children, className }: SectionHeadingProps) {
  return (
    <h3
      className={cn(
        'text-xs font-bold uppercase tracking-[0.08em] text-[var(--section-heading)]',
        'pb-2 border-b-[1.5px] border-rule-strong',
        className,
      )}
    >
      {children}
    </h3>
  );
}

interface DetailRowProps {
  label: string;
  value: ReactNode;
  tabular?: boolean;
  last?: boolean;
  className?: string;
}

/**
 * Shared 2-column key/value row with hairline divider.
 */
function DetailRow({ label, value, tabular = false, last = false, className }: DetailRowProps) {
  return (
    <div
      className={cn(
        'grid grid-cols-[auto_1fr] items-baseline gap-4 py-3',
        !last && 'border-b border-divider',
        className,
      )}
    >
      <dt className="text-sm font-normal text-ink-muted shrink-0">{label}</dt>
      <dd
        className={cn(
          'text-sm font-medium text-text-strong text-right min-w-0',
          tabular && 'tabular-nums',
        )}
      >
        {value}
      </dd>
    </div>
  );
}

export { SectionHeading, DetailRow };
