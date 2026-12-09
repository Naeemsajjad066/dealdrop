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
        // Structure
        'flex min-h-[80px] w-full px-3 py-2 text-sm',
        'rounded-[var(--radius-md)] border',
        // Colors — surface-raise bg, navy-900 text, ink-muted placeholder
        'bg-raise text-navy-900 placeholder:text-ink-muted',
        // No hard-coded shadow — rely on border + surface-raise lift
        'resize-y',
        // Transition
        'transition-colors duration-[var(--duration-fast)]',
        // Focus ring via box-shadow token
        'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
        // Disabled
        'disabled:cursor-not-allowed disabled:opacity-50',
        // State-dependent border
        error
          ? 'border-danger focus-visible:border-danger'
          : 'border-border-input hover:border-navy-700 focus-visible:border-accent',
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = 'Textarea';

export { Textarea };
