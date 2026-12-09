import { type HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const badgeVariants = cva(
  // Base — 24px tall pill, 8px horizontal padding, 12px/600 text
  'inline-flex items-center gap-1.5 h-6 rounded-[var(--radius-full)] px-2 text-xs font-semibold leading-none whitespace-nowrap',
  {
    variants: {
      variant: {
        // navy-100 bg, strong text — Scheduled, neutral statuses (works in light & dark)
        neutral: 'bg-navy-100 text-text-strong',
        // accent-tint bg, accent-ink text — orange-tinted highlights (AA-safe)
        accent:  'bg-accent-tint text-accent-ink',
        // green tint bg, success text — Live
        success: 'bg-success-subtle text-success',
        // amber tint bg, warning text — Sold out
        warning: 'bg-warning-subtle text-warning',
        // red tint bg, danger text — errors, destructive states only
        danger:  'bg-danger-subtle text-danger',
        // bg-sunken, ink-muted text — Draft, Ended (inactive/neutral states)
        // dashed border is added per-use via className when needed (Draft)
        muted:   'bg-bg-sunken text-ink-muted',
      },
    },
    defaultVariants: { variant: 'neutral' },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
  pulse?: boolean;
  /** Render a dashed 1px border (used for Draft status) */
  dashed?: boolean;
}

function Badge({ className, variant, dot, pulse, dashed, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        badgeVariants({ variant }),
        dashed && 'border border-dashed border-current',
        className,
      )}
      {...props}
    >
      {dot && (
        <span
          className={cn(
            'inline-block w-1.5 h-1.5 rounded-full bg-current shrink-0',
            pulse && 'animate-pulse',
          )}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}

export { Badge, badgeVariants };
