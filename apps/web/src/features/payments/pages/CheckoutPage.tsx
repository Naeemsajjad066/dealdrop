/**
 * Customer: Checkout — /checkout/:reservationId
 * design.md 10.4 · requirements.md 7.5, 7.5.1 · modules.md 8.3 steps 6–8
 *
 * Layout: two columns (7/5) on desktop, single column on mobile (payment panel first).
 *
 * State machine drives the entire view:
 *   idle / declined / invalidCard → PaymentPanel (form)
 *   submitting                    → PaymentPanel (loading)
 *   pending                       → PaymentProcessing
 *   confirmed                     → PaymentSuccess
 *   expired                       → PaymentExpired
 *
 * Guards:
 *   - Non-UUID param → NotFound
 *   - 404 from server → NotFound (another user's reservation)
 *   - CONFIRMED / CANCELLED / EXPIRED on load → redirect away
 *   - PAYMENT_PENDING on load → resume processing view immediately
 */
import { useCallback, useEffect, useReducer } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/error-state';
import { buttonVariants } from '@/components/ui/button';
import { isUuid } from '@/lib/uuid';
import { isApiError } from '@/api/http';
import {
  checkoutReducer,
  INITIAL_CONTEXT,
  type CheckoutEvent,
} from '../checkoutMachine';
import {
  useCheckoutReservation,
  usePayMutation,
  useReassuranceTimer,
} from '../hooks';
import { CheckoutSummary } from '../components/CheckoutSummary';
import { PaymentPanel } from '../components/PaymentPanel';
import { PaymentProcessing } from '../components/PaymentProcessing';
import { PaymentSuccess } from '../components/PaymentSuccess';
import { PaymentExpired } from '../components/PaymentExpired';

// ─── Route shell ─────────────────────────────────────────────────────────────

export function CheckoutPage() {
  const { reservationId = '' } = useParams<{ reservationId: string }>();
  if (!isUuid(reservationId)) return <NotFoundView />;
  return <CheckoutContent id={reservationId} />;
}

// ─── Main content ─────────────────────────────────────────────────────────────

function CheckoutContent({ id }: { id: string }) {
  const navigate = useNavigate();
  const [ctx, dispatch] = useReducer(checkoutReducer, INITIAL_CONTEXT);

  // ── Reservation data + polling ────────────────────────────────────────────
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useCheckoutReservation(id);

  const reservation = data?.reservation;

  // ── Resume processing if page loads mid-PAYMENT_PENDING ──────────────────
  useEffect(() => {
    if (!reservation) return;
    if (reservation.status === 'PAYMENT_PENDING' && ctx.state === 'idle') {
      dispatch({ type: 'PAY_202' });
    }
  // Only run when reservation first arrives — not on every status change
  // (the poll resolution block below handles subsequent changes)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reservation?.id]);

  // ── Poll resolution — drive machine from server status changes ────────────
  useEffect(() => {
    if (!reservation || ctx.state !== 'pending') return;
    if (reservation.status === 'CONFIRMED') {
      dispatch({ type: 'POLL_CONFIRMED' });
    } else if (reservation.status === 'HELD') {
      dispatch({
        type: 'POLL_HELD',
        message: "Payment didn't go through. You can try again.",
      });
    } else if (reservation.status === 'EXPIRED') {
      dispatch({ type: 'POLL_EXPIRED' });
    }
  }, [reservation?.status, ctx.state]);

  // ── Redirect non-payable statuses on initial load ─────────────────────────
  useEffect(() => {
    if (!reservation || ctx.state !== 'idle') return;
    if (reservation.status === 'CONFIRMED') {
      navigate('/my-reservations', { replace: true });
    } else if (reservation.status === 'CANCELLED') {
      navigate('/my-reservations', { replace: true });
    }
    // EXPIRED is handled by PaymentExpired view — don't redirect, show the view
  }, [reservation?.status, ctx.state, navigate]);

  // Track reassurance separately — avoids polluting the machine with display logic
  const [showReassurance, dispatchReassurance] = useReducer(
    (_: boolean, action: 'show' | 'clear') => action === 'show',
    false,
  );

  useReassuranceTimer(ctx.state === 'pending', useCallback(() => {
    dispatchReassurance('show');
  }, []));

  // Clear reassurance when no longer pending
  useEffect(() => {
    if (ctx.state !== 'pending') dispatchReassurance('clear');
  }, [ctx.state]);

  // ── Pay mutation ──────────────────────────────────────────────────────────
  const { mutate: pay, isPending: paying } = usePayMutation({
    reservationId: id,
    dealId: reservation?.dealId,
    dispatch: dispatch as (e: CheckoutEvent) => void,
  });

  // ── Loading state ─────────────────────────────────────────────────────────
  if (isLoading) return <CheckoutSkeleton />;

  // ── Error state ───────────────────────────────────────────────────────────
  if (isError) {
    const apiErr = isApiError(error) ? error : null;
    if (apiErr?.status === 404) return <NotFoundView />;
    return <ErrorState error={error} onRetry={() => void refetch()} className="py-16" />;
  }

  if (!reservation) return <NotFoundView />;

  // ── Expired state (reservation or hold) ──────────────────────────────────
  const isExpiredStatus = reservation.status === 'EXPIRED';
  if (ctx.state === 'expired' || isExpiredStatus) {
    return (
      <TwoColumnLayout
        left={<CheckoutSummary reservation={reservation} />}
        right={<PaymentExpired dealId={reservation.dealId} />}
      />
    );
  }

  // ── Success state ─────────────────────────────────────────────────────────
  if (ctx.state === 'confirmed' || reservation.status === 'CONFIRMED') {
    return (
      <TwoColumnLayout
        left={<CheckoutSummary reservation={reservation} />}
        right={<PaymentSuccess reservation={reservation} />}
      />
    );
  }

  // ── Processing state ──────────────────────────────────────────────────────
  if (ctx.state === 'pending') {
    return (
      <TwoColumnLayout
        left={<CheckoutSummary reservation={reservation} />}
        right={<PaymentProcessing showReassurance={showReassurance} />}
      />
    );
  }

  // ── Idle / declined / invalidCard / submitting — show payment form ────────
  return (
    <TwoColumnLayout
      left={<CheckoutSummary reservation={reservation} />}
      right={
        <PaymentPanel
          reservation={reservation}
          ctx={ctx}
          isSubmitting={paying || ctx.state === 'submitting'}
          onPay={(cardNumber) => {
            dispatch({ type: 'SUBMIT' });
            pay(cardNumber);
          }}
          onCancelled={() => navigate('/my-reservations', { replace: true })}
        />
      }
    />
  );
}

// ─── Layout ───────────────────────────────────────────────────────────────────

/**
 * Two-column checkout layout — design.md 10.4.
 * On mobile: payment column first (top), summary below.
 * On desktop: summary left (flex-7), payment right (flex-5).
 */
function TwoColumnLayout({
  left,
  right,
}: {
  left: React.ReactNode;
  right: React.ReactNode;
}) {
  return (
    <div className="flex flex-col-reverse lg:flex-row gap-8 lg:gap-12">
      {/* Summary — right on mobile (bottom), left on desktop */}
      <div className="flex-[7] min-w-0">{left}</div>
      {/* Payment — first on mobile (top), right on desktop */}
      <div className="flex-[5]">
        <div className="rounded-xl border border-border bg-surface p-6">
          {right}
        </div>
      </div>
    </div>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function CheckoutSkeleton() {
  return (
    <div className="flex flex-col-reverse lg:flex-row gap-8 lg:gap-12">
      <div className="flex-[7] flex flex-col gap-4">
        <Skeleton className="h-6 w-40" />
        <div className="flex gap-3">
          <Skeleton className="w-20 h-20 rounded-lg shrink-0" />
          <div className="flex-1 flex flex-col gap-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-20 w-full rounded-lg" />
      </div>
      <div className="flex-[5]">
        <div className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-4">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
    </div>
  );
}

// ─── Not found ────────────────────────────────────────────────────────────────

function NotFoundView() {
  return (
    <div className="py-16 flex flex-col items-start gap-3">
      <p className="text-xs font-medium text-text-muted uppercase tracking-wide">404</p>
      <h1 className="text-2xl font-semibold text-text">Reservation not found</h1>
      <p className="text-sm text-text-muted">
        This reservation doesn't exist or you don't have access to it.
      </p>
      <Link to="/my-reservations" className={buttonVariants({ variant: 'secondary' })}>
        My reservations
      </Link>
    </div>
  );
}
