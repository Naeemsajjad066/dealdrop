import { describe, it, expect } from 'vitest';
import { checkoutReducer, INITIAL_CONTEXT } from '@/features/payments/checkoutMachine';
import type { CheckoutContext, CheckoutEvent } from '@/features/payments/checkoutMachine';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function reduce(ctx: CheckoutContext, event: CheckoutEvent): CheckoutContext {
  return checkoutReducer(ctx, event);
}

function ctx(state: CheckoutContext['state'], errorMessage: string | null = null): CheckoutContext {
  return { state, errorMessage, showReassurance: false };
}

// ─── INITIAL_CONTEXT ─────────────────────────────────────────────────────────

describe('INITIAL_CONTEXT', () => {
  it('starts idle with no error', () => {
    expect(INITIAL_CONTEXT.state).toBe('idle');
    expect(INITIAL_CONTEXT.errorMessage).toBeNull();
    expect(INITIAL_CONTEXT.showReassurance).toBe(false);
  });
});

// ─── SUBMIT ──────────────────────────────────────────────────────────────────

describe('SUBMIT', () => {
  it('idle → submitting, clears errorMessage', () => {
    const result = reduce(ctx('idle', 'old error'), { type: 'SUBMIT' });
    expect(result.state).toBe('submitting');
    expect(result.errorMessage).toBeNull();
  });

  it('declined → submitting (retry allowed)', () => {
    expect(reduce(ctx('declined'), { type: 'SUBMIT' }).state).toBe('submitting');
  });

  it('invalidCard → submitting (retry allowed)', () => {
    expect(reduce(ctx('invalidCard'), { type: 'SUBMIT' }).state).toBe('submitting');
  });

  it('submitting → no-op (guard: already in flight)', () => {
    expect(reduce(ctx('submitting'), { type: 'SUBMIT' }).state).toBe('submitting');
  });

  it('pending → no-op (guard: cannot re-submit while polling)', () => {
    expect(reduce(ctx('pending'), { type: 'SUBMIT' }).state).toBe('pending');
  });

  it('confirmed → no-op (guard: terminal state)', () => {
    expect(reduce(ctx('confirmed'), { type: 'SUBMIT' }).state).toBe('confirmed');
  });

  it('expired → no-op (guard: terminal state)', () => {
    expect(reduce(ctx('expired'), { type: 'SUBMIT' }).state).toBe('expired');
  });
});

// ─── PAY_200 ─────────────────────────────────────────────────────────────────

describe('PAY_200', () => {
  it('submitting → confirmed', () => {
    expect(reduce(ctx('submitting'), { type: 'PAY_200' }).state).toBe('confirmed');
  });

  it('clears errorMessage', () => {
    expect(reduce(ctx('submitting', 'old'), { type: 'PAY_200' }).errorMessage).toBeNull();
  });
});

// ─── PAY_202 ─────────────────────────────────────────────────────────────────

describe('PAY_202', () => {
  it('submitting → pending', () => {
    expect(reduce(ctx('submitting'), { type: 'PAY_202' }).state).toBe('pending');
  });

  it('idle → pending (resume on page reload)', () => {
    expect(reduce(ctx('idle'), { type: 'PAY_202' }).state).toBe('pending');
  });

  it('clears errorMessage', () => {
    expect(reduce(ctx('submitting', 'old'), { type: 'PAY_202' }).errorMessage).toBeNull();
  });
});

// ─── PAY_DECLINED ────────────────────────────────────────────────────────────

describe('PAY_DECLINED', () => {
  it('submitting → declined with the provided message', () => {
    const result = reduce(ctx('submitting'), {
      type: 'PAY_DECLINED',
      message: 'Payment was declined. You can try again while your hold lasts.',
    });
    expect(result.state).toBe('declined');
    expect(result.errorMessage).toBe('Payment was declined. You can try again while your hold lasts.');
  });
});

// ─── PAY_INVALID_CARD ────────────────────────────────────────────────────────

describe('PAY_INVALID_CARD', () => {
  it('submitting → invalidCard with hardcoded message', () => {
    const result = reduce(ctx('submitting'), { type: 'PAY_INVALID_CARD' });
    expect(result.state).toBe('invalidCard');
    expect(result.errorMessage).toBe("That card number isn't valid.");
  });
});

// ─── PAY_EXPIRED ─────────────────────────────────────────────────────────────

describe('PAY_EXPIRED', () => {
  it('submitting → expired', () => {
    expect(reduce(ctx('submitting'), { type: 'PAY_EXPIRED' }).state).toBe('expired');
  });

  it('idle → expired (hold expired on load)', () => {
    expect(reduce(ctx('idle'), { type: 'PAY_EXPIRED' }).state).toBe('expired');
  });

  it('clears errorMessage', () => {
    expect(reduce(ctx('submitting', 'old'), { type: 'PAY_EXPIRED' }).errorMessage).toBeNull();
  });
});

// ─── PAY_ERROR ───────────────────────────────────────────────────────────────

describe('PAY_ERROR', () => {
  it('submitting → idle so user can retry', () => {
    expect(reduce(ctx('submitting'), { type: 'PAY_ERROR', message: 'Oops' }).state).toBe('idle');
  });

  it('stores the message so it can be shown as a banner', () => {
    expect(
      reduce(ctx('submitting'), { type: 'PAY_ERROR', message: 'Network error' }).errorMessage,
    ).toBe('Network error');
  });
});

// ─── POLL_CONFIRMED ──────────────────────────────────────────────────────────

describe('POLL_CONFIRMED', () => {
  it('pending → confirmed', () => {
    expect(reduce(ctx('pending'), { type: 'POLL_CONFIRMED' }).state).toBe('confirmed');
  });

  it('expired → confirmed (payment/expiry race — payment wins)', () => {
    expect(reduce(ctx('expired'), { type: 'POLL_CONFIRMED' }).state).toBe('confirmed');
  });

  it('clears errorMessage', () => {
    expect(reduce(ctx('pending', 'old'), { type: 'POLL_CONFIRMED' }).errorMessage).toBeNull();
  });
});

// ─── POLL_HELD ───────────────────────────────────────────────────────────────

describe('POLL_HELD', () => {
  it('pending → idle so the form shows again', () => {
    expect(
      reduce(ctx('pending'), { type: 'POLL_HELD', message: "Payment didn't go through." }).state,
    ).toBe('idle');
  });

  it('stores the retry message', () => {
    const msg = "Payment didn't go through. You can try again.";
    expect(
      reduce(ctx('pending'), { type: 'POLL_HELD', message: msg }).errorMessage,
    ).toBe(msg);
  });
});

// ─── POLL_EXPIRED ────────────────────────────────────────────────────────────

describe('POLL_EXPIRED', () => {
  it('pending → expired', () => {
    expect(reduce(ctx('pending'), { type: 'POLL_EXPIRED' }).state).toBe('expired');
  });

  it('clears errorMessage', () => {
    expect(reduce(ctx('pending', 'old'), { type: 'POLL_EXPIRED' }).errorMessage).toBeNull();
  });
});

// ─── RESET ───────────────────────────────────────────────────────────────────

describe('RESET', () => {
  it('restores INITIAL_CONTEXT from any state', () => {
    for (const state of ['declined', 'invalidCard', 'expired', 'confirmed', 'pending'] as const) {
      const result = reduce(ctx(state, 'some error'), { type: 'RESET' });
      expect(result).toEqual(INITIAL_CONTEXT);
    }
  });
});

// ─── Immutability ────────────────────────────────────────────────────────────

describe('immutability', () => {
  it('never mutates the input context', () => {
    const original = ctx('idle');
    const frozen = Object.freeze({ ...original });
    // Should not throw even with a frozen object
    expect(() => reduce(frozen, { type: 'SUBMIT' })).not.toThrow();
  });
});
