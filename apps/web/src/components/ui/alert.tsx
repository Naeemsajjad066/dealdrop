import { type HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const alertVariants = cva(
  'relative w-full rounded-[var(--radius-lg)] border-l-4 px-4 py-3 text-sm',
  {
    variants: {
      variant: {
        // Info — navy border, navy-100 tint bg
        info:     'border-navy-700 bg-info-subtle text-navy-900',
        // Success — keep on surface-only as spec requires (#1F7A4D on gypsum fails AA)
        success:  'border-success bg-success-subtle text-navy-900',
        warning:  'border-warning bg-warning-subtle text-navy-900',
        danger:   'border-danger bg-danger-subtle text-navy-900',
      },
    },
    defaultVariants: { variant: 'info' },
  },
);

function Alert({
  className,
  variant,
  ...props
}: HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>) {
  return (
    <div role="alert" className={cn(alertVariants({ variant }), className)} {...props} />
  );
}

function AlertTitle({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn('font-semibold leading-none mb-1 text-navy-700', className)} {...props} />
  );
}

function AlertDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn('text-sm text-ink-body', className)} {...props} />
  );
}

export { Alert, AlertTitle, AlertDescription };
