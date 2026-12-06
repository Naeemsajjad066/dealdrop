import { type HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const alertVariants = cva(
  'relative w-full rounded-lg border-l-4 px-4 py-3 text-sm',
  {
    variants: {
      variant: {
        info: 'border-accent bg-accent-subtle text-text',
        success: 'border-success bg-success-subtle text-text',
        warning: 'border-warning bg-warning-subtle text-text',
        danger: 'border-danger bg-danger-subtle text-text',
      },
    },
    defaultVariants: { variant: 'info' },
  },
);

function Alert({ className, variant, ...props }: HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>) {
  return <div role="alert" className={cn(alertVariants({ variant }), className)} {...props} />;
}

function AlertTitle({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('font-medium leading-none mb-1', className)} {...props} />;
}

function AlertDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-sm text-text-muted', className)} {...props} />;
}

export { Alert, AlertTitle, AlertDescription };
