/**
 * Customer: Checkout — /checkout/:reservationId
 */
import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { isApiError } from '@/api/http';
import { ResourceStateView } from '@/components/common/ResourceStateView';
import { ErrorState } from '@/components/ui/error-state';
import { ROUTES } from '@/constants/routes.constants';
import { isUuid } from '@/lib/uuid';
import { CheckoutSkeleton } from '../components/CheckoutSkeleton';
import { CheckoutSummary } from '../components/CheckoutSummary';
import { PaymentExpired } from '../components/PaymentExpired';
import { PaymentPanel } from '../components/PaymentPanel';
import { PaymentProcessing } from '../components/PaymentProcessing';
import { PaymentSuccess } from '../components/PaymentSuccess';
import { useCheckoutFlow } from '../hooks/useCheckoutFlow';

function ReservationNotFound() {
  return (
    <ResourceStateView
      code="404"
      title="Reservation not found"
      description="This reservation doesn't exist or you don't have access to it."
      actionLabel="My reservations"
      actionTo={ROUTES.MY_RESERVATIONS}
    />
  );
}

function TwoColumnLayout({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="flex flex-col-reverse lg:flex-row gap-8 lg:gap-12">
      <div className="flex-[7] min-w-0">{left}</div>
      <div className="flex-[5]">
        <div className="rounded-[var(--radius-lg)] border border-divider bg-surface p-6">{right}</div>
      </div>
    </div>
  );
}

export function CheckoutPage() {
  const { reservationId = '' } = useParams<{ reservationId: string }>();
  if (!isUuid(reservationId)) return <ReservationNotFound />;
  return <CheckoutContent id={reservationId} />;
}

function CheckoutContent({ id }: { id: string }) {
  const {
    ctx,
    reservation,
    isLoading,
    isError,
    error,
    refetch,
    showReassurance,
    isSubmitting,
    handlePay,
    goToMyReservations,
  } = useCheckoutFlow(id);

  if (isLoading) return <CheckoutSkeleton />;

  if (isError && ctx.state !== 'pending') {
    if (isApiError(error) && error.status === 404) return <ReservationNotFound />;
    return <ErrorState error={error} onRetry={() => void refetch()} className="py-16" />;
  }

  if (!reservation && ctx.state !== 'pending') return <ReservationNotFound />;

  const serverIsPending = reservation?.status === 'PAYMENT_PENDING';
  const serverIsConfirmed = reservation?.status === 'CONFIRMED';
  const isExpiredStatus = reservation?.status === 'EXPIRED';

  if (ctx.state === 'confirmed' || serverIsConfirmed) {
    if (!reservation) {
      goToMyReservations();
      return null;
    }
    return (
      <TwoColumnLayout
        left={<CheckoutSummary reservation={reservation} />}
        right={<PaymentSuccess reservation={reservation} />}
      />
    );
  }

  if ((ctx.state === 'expired' || isExpiredStatus) && !serverIsPending && !serverIsConfirmed) {
    if (!reservation) {
      return (
        <div className="flex justify-center py-16">
          <PaymentExpired />
        </div>
      );
    }
    return (
      <TwoColumnLayout
        left={<CheckoutSummary reservation={reservation} />}
        right={<PaymentExpired dealId={reservation.dealId} />}
      />
    );
  }

  const machineIsTerminal =
    ctx.state === 'declined' ||
    ctx.state === 'invalidCard' ||
    ctx.state === 'idle' ||
    ctx.state === 'expired';

  if (
    ctx.state === 'submitting' ||
    ctx.state === 'pending' ||
    (serverIsPending && !machineIsTerminal)
  ) {
    return reservation ? (
      <TwoColumnLayout
        left={<CheckoutSummary reservation={reservation} />}
        right={<PaymentProcessing showReassurance={showReassurance} />}
      />
    ) : (
      <div className="flex justify-center py-16">
        <PaymentProcessing showReassurance={showReassurance} />
      </div>
    );
  }

  if (!reservation) return <ReservationNotFound />;

  return (
    <TwoColumnLayout
      left={<CheckoutSummary reservation={reservation} />}
      right={
        <PaymentPanel
          reservation={reservation}
          ctx={ctx}
          isSubmitting={isSubmitting}
          onPay={handlePay}
          onCancelled={goToMyReservations}
        />
      }
    />
  );
}
