/**
 * Processing view — shown after a 202 response while polling for the final status.
 * requirements.md 7.5.1 — MUST never show the word "failed" or any failure indicator.
 */
interface PaymentProcessingProps {
  showReassurance: boolean;
}

export function PaymentProcessing({ showReassurance }: PaymentProcessingProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-5 py-10 text-center">
      {/* Spinner */}
      <span
        className="w-10 h-10 border-4 border-navy-100 border-t-accent rounded-full animate-spin"
        aria-hidden="true"
      />

      <div className="flex flex-col gap-2">
        <p className="text-base font-semibold text-text-strong">Confirming your payment</p>
        <p className="text-sm text-ink-muted max-w-xs">
          Do not pay again or close this page while we confirm with the payment
          provider.
        </p>

        {/* Reassurance note — appears after ~60 s, never implies failure */}
        {showReassurance && (
          <p className="text-xs text-ink-muted mt-2 max-w-xs">
            Still confirming with the payment provider. This is taking a little
            longer than usual — please keep this page open.
          </p>
        )}
      </div>
    </div>
  );
}
