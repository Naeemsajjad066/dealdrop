/**
 * Expired view — shown when hold has expired (HOLD_EXPIRED or reservation EXPIRED).
 * requirements.md 7.5.1 (hold expired outcome)
 */
import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui/button';

interface PaymentExpiredProps {
  dealId?: string;
}

export function PaymentExpired({ dealId }: PaymentExpiredProps) {
  return (
    <div className="flex flex-col gap-4 py-6">
      <div className="flex flex-col gap-1">
        <p className="text-xs font-medium text-danger uppercase tracking-wide">
          Hold expired
        </p>
        <h2 className="text-xl font-semibold text-text">
          Your hold expired
        </h2>
        <p className="text-sm text-text-muted max-w-sm">
          The units were released back to available stock. If the deal is still
          live you can reserve again.
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        {dealId && (
          <Link
            to={`/deals/${dealId}`}
            className={buttonVariants({ variant: 'primary', size: 'md' })}
          >
            Back to deal
          </Link>
        )}
        <Link
          to="/"
          className={buttonVariants({ variant: 'secondary', size: 'md' })}
        >
          Browse deals
        </Link>
      </div>
    </div>
  );
}
