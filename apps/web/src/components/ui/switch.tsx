import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cn } from '@/lib/cn';

function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        'peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center',
        'rounded-[var(--radius-full)] border-2 border-transparent',
        'transition-colors duration-[var(--duration-fast)]',
        'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
        'disabled:cursor-not-allowed disabled:opacity-50',
        // Off — divider-colored track; On — navy-700 (keep orange for CTAs only)
        'bg-divider data-[state=checked]:bg-navy-700',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          // Thumb — surface-raise (white), no hard-coded bg-white
          'pointer-events-none block h-4 w-4 rounded-full bg-raise',
          'shadow-[var(--shadow-xs)]',
          'transition-transform duration-[var(--duration-fast)]',
          'data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0',
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
