/**
 * Payment panel — right column of the checkout page while in idle/declined/invalidCard state.
 * Card number input, Pay button, cancel link, test cards helper.
 * requirements.md 7.5 · modules.md 8.3 steps 5–7, 10
 *
 * Card value is kept only in react-hook-form state and cleared after submit.
 * It is never logged or stored anywhere else.
 */
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CancelReservationDialog } from '@/features/reservations/components/CancelReservationDialog';
import { useCancelMutation } from '@/features/reservations/hooks';
import { TestCardsHelper } from './TestCardsHelper';
import { formatCardNumber, digitsOnly } from '../cardFormat';
import { cardSchema, type CardFormValues } from '../schemas';
import type { CheckoutContext } from '../checkoutMachine';
import { useState } from 'react';
import type { components } from '@/api/schema';

type Reservation = components['schemas']['Reservation'];

interface PaymentPanelProps {
  reservation: Reservation;
  ctx: CheckoutContext;
  isSubmitting: boolean;
  onPay: (cardNumber: string) => void;
  /** Called after a successful cancel so the page can redirect. */
  onCancelled: () => void;
}

export function PaymentPanel({
  reservation,
  ctx,
  isSubmitting,
  onPay,
  onCancelled,
}: PaymentPanelProps) {
  const [cancelOpen, setCancelOpen] = useState(false);

  const { mutate: cancel, isPending: cancelling } = useCancelMutation({
    reservationId: reservation.id,
    dealId: reservation.dealId,
    onSuccess: () => {
      setCancelOpen(false);
      onCancelled();
    },
  });

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    clearErrors,
    formState: { errors },
  } = useForm<CardFormValues>({
    resolver: zodResolver(cardSchema),
    defaultValues: { cardNumber: '' },
  });

  // Format the card input live as the user types
  const rawCard = watch('cardNumber');
  useEffect(() => {
    const formatted = formatCardNumber(rawCard);
    if (formatted !== rawCard) {
      setValue('cardNumber', formatted, { shouldValidate: false });
    }
  }, [rawCard, setValue]);

  // Clear field error when machine resets to idle/declined after a new key rotation
  useEffect(() => {
    if (ctx.state === 'idle') clearErrors('cardNumber');
  }, [ctx.state, clearErrors]);

  function onSubmit(values: CardFormValues) {
    // values.cardNumber is already digits-only after the Zod transform
    onPay(values.cardNumber);
    // Wipe the field immediately — card value must not persist after submit
    setValue('cardNumber', '');
  }

  const holdExpired = new Date(reservation.expiresAt) <= new Date();

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold text-text">Payment</h2>

      {/* Machine-level error banner (declined, generic error) */}
      {ctx.errorMessage && ctx.state !== 'invalidCard' && (
        <Alert variant="danger">
          <AlertDescription>{ctx.errorMessage}</AlertDescription>
        </Alert>
      )}

      {/* Hold expired warning */}
      {holdExpired && (
        <Alert variant="warning">
          <AlertDescription>
            Your hold has expired. Payment may no longer be accepted.
          </AlertDescription>
        </Alert>
      )}

      {/* Card number field */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="cardNumber" className="text-sm font-medium text-text">
          Card number
        </label>
        <input
          id="cardNumber"
          type="text"
          inputMode="numeric"
          autoComplete="cc-number"
          placeholder="0000 0000 0000 0000"
          maxLength={19} /* 16 digits + 3 spaces */
          disabled={isSubmitting || holdExpired}
          aria-invalid={!!(errors.cardNumber || ctx.state === 'invalidCard')}
          aria-describedby={
            errors.cardNumber || ctx.state === 'invalidCard'
              ? 'card-error'
              : undefined
          }
          className="h-10 rounded-md border border-border-strong bg-surface px-3 text-sm font-mono tabular text-text placeholder:text-text-subtle focus:outline-2 focus:outline-accent focus:outline-offset-2 disabled:opacity-50 disabled:pointer-events-none aria-invalid:border-danger"
          {...register('cardNumber', {
            onChange: (e) => {
              // Allow only digits and spaces; re-format on every keystroke
              const raw = (e.target as HTMLInputElement).value;
              const digits = digitsOnly(raw);
              setValue('cardNumber', formatCardNumber(digits), { shouldValidate: false });
            },
          })}
        />
        {/* Per-field error: schema validation OR INVALID_CARD from server */}
        {(errors.cardNumber || ctx.state === 'invalidCard') && (
          <p id="card-error" className="text-xs text-danger" role="alert">
            {ctx.state === 'invalidCard'
              ? "That card number isn't valid."
              : (errors.cardNumber?.message ?? 'Please check the card number.')}
          </p>
        )}
      </div>

      {/* Test cards helper (dev/demo only) */}
      <TestCardsHelper
        onUse={(formatted) => {
          setValue('cardNumber', formatted, { shouldValidate: false });
          clearErrors('cardNumber');
        }}
      />

      {/* Pay button */}
      <Button
        type="submit"
        variant="primary"
        size="lg"
        className="w-full"
        loading={isSubmitting}
        disabled={isSubmitting || holdExpired}
      >
        {holdExpired ? 'Hold expired' : 'Pay now'}
      </Button>

      {/* Cancel — only while HELD */}
      {reservation.status === 'HELD' && (
        <button
          type="button"
          className="text-xs text-danger hover:underline underline-offset-2 self-center"
          onClick={() => setCancelOpen(true)}
          disabled={isSubmitting}
        >
          Cancel reservation
        </button>
      )}

      <CancelReservationDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        onConfirm={() => cancel(reservation.id)}
        loading={cancelling}
        quantity={reservation.quantity}
      />
    </form>
  );
}
