/**
 * Hold countdown — prominent timer showing how long the customer has to pay.
 * Used in ReservePanel (compact) and ReservationCard (compact) and CheckoutPage (hero).
 * requirements.md 7.4, 7.5 · design.md 10.3
 */
import { Countdown } from '@/components/domain/Countdown';
import { cn } from '@/lib/cn';

interface HoldCountdownProps {
  expiresAt: string;
  size?: 'hero' | 'title' | 'inline';
  className?: string;
}

export function HoldCountdown({ expiresAt, size = 'inline', className }: HoldCountdownProps) {
  return (
    <div className={cn('flex flex-col gap-0.5', className)}>
      <Countdown target={expiresAt} size={size} doneLabel="Hold expired" />
      <p className={cn('text-text-subtle', size === 'hero' ? 'text-sm' : 'text-xs')}>
        remaining to complete payment
      </p>
    </div>
  );
}
