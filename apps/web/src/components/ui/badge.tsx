import { type HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-xs font-medium leading-none border',
  {
    variants: {
      variant: {
        neutral: 'bg-surface-subtle text-text-muted border-border',
        accent: 'bg-accent-subtle text-accent border-accent/20',
        success: 'bg-success-subtle text-success border-success/20',
        warning: 'bg-warning-subtle text-warning border-warning/20',
        danger: 'bg-danger-subtle text-danger border-danger/20',
        muted: 'bg-surface-inset text-text-subtle border-border',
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
}

function Badge({ className, variant, dot, pulse, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot && (
        <span
          className={cn(
            'inline-block w-1.5 h-1.5 rounded-full bg-current',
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
