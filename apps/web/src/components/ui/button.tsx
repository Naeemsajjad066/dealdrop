import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 font-semibold leading-none',
    'rounded-[var(--radius-md)] border no-underline hover:no-underline',
    'transition-colors duration-[var(--duration-fast)]',
    'cursor-pointer select-none shrink-0',
    'disabled:pointer-events-none disabled:opacity-50',
    // Focus ring via box-shadow token
    'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
    // Hover lift 1px + active press down
    'hover:-translate-y-px active:translate-y-0',
    'motion-reduce:hover:translate-y-0',
  ].join(' '),
  {
    variants: {
      variant: {
        // Primary — orange fill, navy-900 text (never white on orange)
        primary: [
          'bg-accent text-on-accent border-accent',
          'hover:bg-accent-hover hover:border-accent-hover',
          'active:bg-accent-press active:border-accent-press',
        ].join(' '),
        // Secondary — navy-700 fill, gypsum text
        secondary: [
          'bg-navy-700 text-[var(--on-navy)] border-navy-700',
          'hover:bg-navy-600 hover:border-navy-600',
          'active:bg-navy-800 active:border-navy-800',
        ].join(' '),
        // Outline — transparent, strong border & text
        outline: [
          'bg-transparent text-[var(--dialog-title)] border-[var(--rule-strong)]',
          'hover:bg-navy-100',
          'active:bg-navy-100',
        ].join(' '),
        // Ghost — transparent, ink-body text
        ghost: [
          'bg-transparent text-ink-body border-transparent',
          'hover:bg-navy-100 hover:border-navy-100',
        ].join(' '),
        // Danger — semantic red, surface-raise text for contrast
        danger: [
          'bg-danger text-raise border-danger',
          'hover:bg-danger/90 hover:border-danger/90',
        ].join(' '),
        // Link — accent-ink text, no border, no background
        link: [
          'bg-transparent text-accent-ink border-transparent',
          'underline-offset-4 hover:underline',
          'p-0 h-auto',
          'hover:translate-y-0',
        ].join(' '),
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-9 px-4 text-sm',
        lg: 'h-10 px-5 text-sm',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, loading, disabled, children, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        disabled={disabled ?? loading}
        aria-busy={loading}
        {...props}
      >
        {loading && (
          <span
            className="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0"
            aria-hidden="true"
          />
        )}
        {children}
      </Comp>
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
