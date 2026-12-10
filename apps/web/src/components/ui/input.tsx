import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, type, ...props }, ref) => (
    <input
      type={type}
      ref={ref}
      className={cn(
        // Structure
        'flex h-9 w-full px-3 py-1 text-sm',
        'rounded-[var(--radius-md)] border',
        // Colors — surface-raise bg, text-strong text, text-tertiary placeholder
        'bg-raise text-text-strong placeholder:text-text-tertiary',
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
Input.displayName = 'Input';

export { Input };
