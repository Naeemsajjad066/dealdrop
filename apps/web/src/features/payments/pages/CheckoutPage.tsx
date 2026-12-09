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
  type CheckoutState,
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

  // ── Resume correct state when page first loads ───────────────────────────
  useEffect(() => {
    if (!reservation || ctx.state !== 'idle') return;
    if (reservation.status === 'PAYMENT_PENDING') {
      dispatch({ type: 'PAY_202' });
    }
  // Only run when reservation first arrives — subsequent changes handled by
  // the poll resolution effect and the redirect/sync effect above.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reservation?.id]);

  // ── Poll resolution — drive machine from server status changes ────────────
  useEffect(() => {
    if (!reservation) return;

    // CONFIRMED always wins — even if the machine already moved to expired.
    // This covers the race: expiry worker fires first → machine goes expired →
    // payment worker confirms → reservation flips to CONFIRMED.
    if (reservation.status === 'CONFIRMED') {
      if (ctx.state === 'pending' || ctx.state === 'expired') {
        dispatch({ type: 'POLL_CONFIRMED' });
      }
      return;
    }

    // Only process remaining transitions while in pending state
    if (ctx.state !== 'pending') return;

    if (reservation.status === 'EXPIRED') {
      dispatch({ type: 'POLL_EXPIRED' });
    } else if (reservation.status === 'HELD') {
      const holdExpired = new Date(reservation.expiresAt) <= new Date();
      if (holdExpired) {
        dispatch({ type: 'POLL_EXPIRED' });
      } else {
        dispatch({
          type: 'POLL_HELD',
          message: "Payment didn't go through. You can try again.",
        });
      }
    }
    // PAYMENT_PENDING: keep waiting — never dispatch anything
  }, [reservation?.status, reservation?.expiresAt, ctx.state]);

  // ── Expire immediately when hold countdown reaches zero ──────────────────
  // The redirect/sync effect already maps HELD+expired → PAY_EXPIRED, but it
  // only reruns when reservation.status changes (which needs a server round-trip).
  // This timer fires after the countdown display has visually reached zero:
  //   - wait until expiresAt passes (ms <= 0)
  //   - add 1100ms buffer so the 1-second interval countdown finishes its last
  //     tick and shows "00:00:00" before the expired screen replaces it.
  // Guard: only applies while in idle/declined/invalidCard (not pending — a
  // payment in flight may still succeed even after the UI countdown hits zero).
  useEffect(() => {
    if (!reservation) return;
    if (reservation.status !== 'HELD') return;
    // Don't interfere while a payment is in flight — it may still succeed
    const activeStates: CheckoutState[] = ['pending', 'submitting'];
    if (activeStates.includes(ctx.state)) return;

    const ms = new Date(reservation.expiresAt).getTime() - Date.now();

    // Add 1100ms so the countdown display reaches "00:00:00" before the screen flips.
    // The countdown ticks every 1000ms (floor-based), so without this buffer the
    // expired screen can appear while the display still shows "00:00:02".
    const DISPLAY_BUFFER_MS = 1100;
    const delay = Math.max(0, ms) + DISPLAY_BUFFER_MS;

    // Schedule dispatch at the exact expiry moment + display buffer
    const timer = setTimeout(() => {
      dispatch({ type: 'PAY_EXPIRED' });
    }, delay);

    return () => clearTimeout(timer);
  }, [reservation?.expiresAt, reservation?.status, ctx.state]);

  // ── Redirect / status sync effect ────────────────────────────────────────
  useEffect(() => {
    if (!reservation) return;

    // PAYMENT_PENDING: server is still processing — machine must be in pending.
    // If the machine somehow drifted to idle (race on first load), fix it here.
    if (reservation.status === 'PAYMENT_PENDING') {
      if (ctx.state === 'idle') dispatch({ type: 'PAY_202' });
      return; // Never do anything else while server says PAYMENT_PENDING
    }

    // CONFIRMED: redirect to My Reservations when machine is idle (page loaded
    // while already confirmed). If machine is pending the poll resolution effect
    // shows the success screen on this page — do NOT redirect from here.
    if (
      (reservation.status === 'CONFIRMED' || reservation.status === 'CANCELLED') &&
      ctx.state === 'idle'
    ) {
      navigate('/my-reservations', { replace: true });
      return;
    }

    // If machine reset to idle (after POLL_HELD) but the hold is now expired,
    // move straight to the expired view rather than showing the disabled form.
    // Use a small buffer (same as the timer above) so the countdown finishes
    // displaying "00:00:00" before the screen flips.
    if (
      ctx.state === 'idle' &&
      reservation.status === 'HELD' &&
      new Date(reservation.expiresAt).getTime() + 1100 <= Date.now()
    ) {
      dispatch({ type: 'PAY_EXPIRED' });
      return;
    }

    // Server says expired — make sure machine reflects it
    if (ctx.state === 'idle' && reservation.status === 'EXPIRED') {
      dispatch({ type: 'PAY_EXPIRED' });
    }
  }, [reservation?.status, reservation?.expiresAt, ctx.state, navigate]);

  // Track reassurance separately — avoids polluting the machine with display logic
  const [showReassurance, dispatchReassurance] = useReducer(
    (_: boolean, action: 'show' | 'clear') => action === 'show',
    false,
  );

  useReassuranceTimer(ctx.state === 'pending', useCallback(() => {
    dispatchReassurance('show');
  }, []));

  // Clear reassurance when no longer in a processing state
  useEffect(() => {
    if (ctx.state !== 'pending' && ctx.state !== 'submitting') dispatchReassurance('clear');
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
  // During PAYMENT_PENDING we must NEVER show an error — payment might still
  // succeed. Swallow poll errors silently and keep the processing view.
  if (isError && ctx.state !== 'pending') {
    const apiErr = isApiError(error) ? error : null;
    if (apiErr?.status === 404) return <NotFoundView />;
    return <ErrorState error={error} onRetry={() => void refetch()} className="py-16" />;
  }

  if (!reservation && ctx.state !== 'pending') return <NotFoundView />;

  // ── Expired state ────────────────────────────────────────────────────────
  // NEVER show expired while server says PAYMENT_PENDING — payment might still
  // succeed. The assignment brief is explicit: never show failure while pending.
  const serverIsPending = reservation?.status === 'PAYMENT_PENDING';
  const serverIsConfirmed = reservation?.status === 'CONFIRMED';
  const isExpiredStatus = reservation?.status === 'EXPIRED';

  // CONFIRMED always wins at render time — covers the payment/expiry race where
  // the machine is briefly in `expired` but the server already confirmed.
  if (ctx.state === 'confirmed' || serverIsConfirmed) {
    if (!reservation) {
      navigate('/my-reservations', { replace: true });
      return null;
    }
    return (
      <TwoColumnLayout
        left={<CheckoutSummary reservation={reservation} />}
        right={<PaymentSuccess reservation={reservation} />}
      />
    );
  }

  // NEVER show expired while server says PAYMENT_PENDING or CONFIRMED.
  if ((ctx.state === 'expired' || isExpiredStatus) && !serverIsPending && !serverIsConfirmed) {
    if (!reservation) {
      // Shouldn't happen, but guard against a render crash
      return <div className="flex justify-center py-16"><PaymentExpired /></div>;
    }
    return (
      <TwoColumnLayout
        left={<CheckoutSummary reservation={reservation} />}
        right={<PaymentExpired dealId={reservation.dealId} />}
      />
    );
  }

  // ── Processing state ─────────────────────────────────────────────────────
  // Show the processing view as soon as Pay is clicked (submitting) so there
  // is no flicker between the button spinner and the full processing screen.
  // Also covers: machine=pending, server=PAYMENT_PENDING (drift on first load).
  //
  // IMPORTANT: serverIsPending is only allowed to show the processing view when
  // the machine itself is not yet in a terminal state. If the machine has already
  // resolved (declined, invalidCard, idle after POLL_HELD, etc.), stale cached
  // PAYMENT_PENDING data from an in-flight invalidation refetch must not send
  // us back to the processing screen and cause a flicker.
  const machineIsTerminal =
    ctx.state === 'declined' ||
    ctx.state === 'invalidCard' ||
    ctx.state === 'idle' ||
    ctx.state === 'expired';
  if (ctx.state === 'submitting' || ctx.state === 'pending' || (serverIsPending && !machineIsTerminal)) {
    return reservation ? (
      <TwoColumnLayout
        left={<CheckoutSummary reservation={reservation} />}
        right={<PaymentProcessing showReassurance={showReassurance} />}
      />
    ) : (
      // Reservation data temporarily unavailable — show processing without summary
      <div className="flex justify-center py-16">
        <PaymentProcessing showReassurance={showReassurance} />
      </div>
    );
  }

  // ── Idle / declined / invalidCard / submitting — show payment form ────────
  // If reservation is somehow null here, show not-found rather than crashing
  if (!reservation) return <NotFoundView />;

  return (
    <TwoColumnLayout
      left={<CheckoutSummary reservation={reservation} />}
      right={
        <PaymentPanel
          reservation={reservation}
          ctx={ctx}
          isSubmitting={paying || (ctx.state as CheckoutState) === 'submitting'}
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
