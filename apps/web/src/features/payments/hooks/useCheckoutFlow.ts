import { useCallback, useEffect, useReducer } from 'react';
import { useNavigate } from 'react-router-dom';
import { CHECKOUT_MESSAGES, CHECKOUT_TIMING } from '@/constants/payments.constants';
import { ROUTES } from '@/constants/routes.constants';
import {
  checkoutReducer,
  INITIAL_CONTEXT,
  type CheckoutEvent,
  type CheckoutState,
} from '../checkoutMachine';
import { useCheckoutReservation, usePayMutation, useReassuranceTimer } from '../hooks';

/**
 * Orchestrates the checkout state machine, reservation polling, expiry timer,
 * reassurance banner, and payment submission for CheckoutPage.
 */
export function useCheckoutFlow(reservationId: string) {
  const navigate = useNavigate();
  const [ctx, dispatch] = useReducer(checkoutReducer, INITIAL_CONTEXT);

  const { data, isLoading, isError, error, refetch } = useCheckoutReservation(reservationId);
  const reservation = data?.reservation;

  // Resume correct state when page first loads
  useEffect(() => {
    if (!reservation || ctx.state !== 'idle') return;
    if (reservation.status === 'PAYMENT_PENDING') {
      dispatch({ type: 'PAY_202' });
    }
    // Only run when reservation first arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reservation?.id]);

  // Poll resolution — drive machine from server status changes
  useEffect(() => {
    if (!reservation) return;

    if (reservation.status === 'CONFIRMED') {
      if (ctx.state === 'pending' || ctx.state === 'expired') {
        dispatch({ type: 'POLL_CONFIRMED' });
      }
      return;
    }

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
          message: CHECKOUT_MESSAGES.POLL_HELD_RETRY,
        });
      }
    }
  }, [reservation?.status, reservation?.expiresAt, ctx.state]);

  // Expire immediately when hold countdown reaches zero
  useEffect(() => {
    if (!reservation || reservation.status !== 'HELD') return;
    const activeStates: CheckoutState[] = ['pending', 'submitting'];
    if (activeStates.includes(ctx.state)) return;

    const ms = new Date(reservation.expiresAt).getTime() - Date.now();
    const delay = Math.max(0, ms) + CHECKOUT_TIMING.EXPIRY_DISPLAY_BUFFER_MS;

    const timer = setTimeout(() => {
      dispatch({ type: 'PAY_EXPIRED' });
    }, delay);

    return () => clearTimeout(timer);
  }, [reservation?.expiresAt, reservation?.status, ctx.state]);

  // Redirect / status sync effect
  useEffect(() => {
    if (!reservation) return;

    if (reservation.status === 'PAYMENT_PENDING') {
      if (ctx.state === 'idle') dispatch({ type: 'PAY_202' });
      return;
    }

    if (
      (reservation.status === 'CONFIRMED' || reservation.status === 'CANCELLED') &&
      ctx.state === 'idle'
    ) {
      navigate(ROUTES.MY_RESERVATIONS, { replace: true });
      return;
    }

    if (
      ctx.state === 'idle' &&
      reservation.status === 'HELD' &&
      new Date(reservation.expiresAt).getTime() + CHECKOUT_TIMING.EXPIRY_DISPLAY_BUFFER_MS <=
        Date.now()
    ) {
      dispatch({ type: 'PAY_EXPIRED' });
      return;
    }

    if (ctx.state === 'idle' && reservation.status === 'EXPIRED') {
      dispatch({ type: 'PAY_EXPIRED' });
    }
  }, [reservation?.status, reservation?.expiresAt, ctx.state, navigate]);

  const [showReassurance, dispatchReassurance] = useReducer(
    (_: boolean, action: 'show' | 'clear') => action === 'show',
    false,
  );

  useReassuranceTimer(
    ctx.state === 'pending',
    useCallback(() => {
      dispatchReassurance('show');
    }, []),
  );

  useEffect(() => {
    if (ctx.state !== 'pending' && ctx.state !== 'submitting') {
      dispatchReassurance('clear');
    }
  }, [ctx.state]);

  const { mutate: pay, isPending: paying } = usePayMutation({
    reservationId,
    dealId: reservation?.dealId,
    dispatch: dispatch as (e: CheckoutEvent) => void,
  });

  const handlePay = useCallback(
    (cardNumber: string) => {
      dispatch({ type: 'SUBMIT' });
      pay(cardNumber);
    },
    [pay],
  );

  const goToMyReservations = useCallback(() => {
    navigate(ROUTES.MY_RESERVATIONS, { replace: true });
  }, [navigate]);

  return {
    ctx,
    reservation,
    isLoading,
    isError,
    error,
    refetch,
    showReassurance,
    isSubmitting: paying || ctx.state === 'submitting',
    handlePay,
    goToMyReservations,
  };
}
