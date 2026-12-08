import { forwardRef, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[80px] w-full rounded-md border bg-surface px-3 py-2 text-sm text-text',
        'shadow-[0_1px_2px_rgb(0_0_0/0.06)]',
        'placeholder:text-text-subtle resize-y',
        'transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-0',
        'disabled:cursor-not-allowed disabled:opacity-50',
        error
          ? 'border-danger focus-visible:outline-danger'
          : 'border-border-strong/80 hover:border-border-strong focus-visible:outline-accent',
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = 'Textarea';

export { Textarea };
