# Race condition: payment arrives at the exact moment a hold expires

## The scenario

A customer holds a reservation. The hold clock reaches zero at the same instant their payment
request hits the server. Two concurrent actors now try to act on the same row:

- The **expiry worker** (`reservation.expire`) scans for HELD rows past `expiresAt` and wants
  to mark the reservation EXPIRED and return the stock.
- The **pay endpoint** (or the **payment check worker**) receives a payment result and wants to
  transition the reservation to CONFIRMED (or back to HELD on a decline, or EXPIRED on
  decline-with-expired-hold).

Which one wins? Can both succeed? Can stock be double-released?

---

## How the code resolves it

### Lock order eliminates the race

Every code path that touches both a deal and a reservation acquires locks in the same order:

1. `SELECT … FOR UPDATE` on the **deal** row (`lockDeal`)
2. `SELECT … FOR UPDATE` on the **reservation** row (`lockReservation`)

This is enforced in:

| File | Function |
|---|---|
| `reservations.service.ts` | `createReservation`, `cancelReservation` |
| `payments.service.ts` | `payReservation` (Tx 1), `applyPaymentResult` (Tx 2) |
| `payment.check.ts` (worker) | `applyResult` |
| `reservation.expire.ts` (worker) | `expireSingle` |

Because both paths lock the **same two rows** in the **same order**, PostgreSQL serialises them.
One transaction acquires both locks and runs to completion; the other blocks until the first
commits, then acquires the locks and reads the committed state.

### The status re-check is the decisive gate

After acquiring locks, every path re-reads the current status and re-evaluates the expiry time
using `clock_timestamp()` (real-time, not the transaction snapshot). The logic then branches:

#### Pay endpoint — Transaction 1 (Step 1 in `payReservation`)

```
if (reservation.status !== 'HELD')   → 400 INVALID_STATE
if (reservation.expiresAt <= now)    → 400 HOLD_EXPIRED
```

If the expiry worker won the lock first and already set the row to EXPIRED, the pay endpoint
reads `status = EXPIRED`, hits the first guard, and returns `400 INVALID_STATE`.
No payment is inserted. No stock move happens. The worker already returned the stock.

If the pay endpoint won and set the row to PAYMENT_PENDING, the expiry worker reads
`status = PAYMENT_PENDING` (not HELD), hits its own guard (`reservation.status !== 'HELD'`),
logs a skip, and exits. The expiry job does nothing further.

#### Pay endpoint — Transaction 2 / `applyPaymentResult`

This runs after the external charge call, which can take seconds. By that time the hold may
have genuinely expired. The expiry check here uses `clock_timestamp()` again:

```
const holdExpired = reservation.expiresAt <= currentTime;
```

| Mock result | hold still valid | hold expired |
|---|---|---|
| APPROVED | → CONFIRMED, ledger delta 0 | → CONFIRMED, ledger delta 0 |
| DECLINED / INVALID_CARD | → back to HELD, retry allowed | → EXPIRED, stock released |
| Timeout / PROCESSING | → stay PAYMENT_PENDING | → stay PAYMENT_PENDING |

APPROVED always wins regardless of expiry — a payment accepted before `expiresAt` (which
was enforced in Transaction 1) is honoured. This is stated as the governing rule in AGENTS.md
section 10: *"a payment accepted before `expires_at` wins."*

#### Expiry worker — `expireSingle`

Inside the locked transaction:

```
if (reservation.status !== 'HELD')   → skip (log and return 0)
if (reservation.expiresAt > now)     → skip (not yet expired)
```

The worker only acts when `status = HELD AND expiresAt <= now`. Any other state is a no-op.

#### Payment check worker — `applyResult` / `checkSingle`

Before entering the transaction, the worker checks the payment row:

```
if (!payment || payment.status !== 'PENDING') → skip
```

Inside the transaction it also re-checks the payment row under lock before writing anything.
This double-check means even if two worker instances run simultaneously against the same
PAYMENT_PENDING reservation, only one will find `status = PENDING` and proceed; the other
will log a skip.

---

## All possible interleavings and their outcomes

| Who acquires the lock first | What happens | Final state | Stock |
|---|---|---|---|
| **Expiry worker** wins; hold has passed | Sets EXPIRED, returns stock. Pay endpoint then reads EXPIRED → 400 INVALID_STATE. | EXPIRED | Returned once |
| **Pay endpoint Tx 1** wins; hold has not passed | Sets PAYMENT_PENDING. Expiry worker reads non-HELD → skips. Payment later APPROVED → CONFIRMED. | CONFIRMED | Never returned |
| **Pay endpoint Tx 1** wins; `expiresAt` passes during the external charge call | Tx 1 let it through (hold was valid at lock time). Tx 2 runs after the charge; `holdExpired` is now true. If APPROVED → CONFIRMED (payment won). If DECLINED → EXPIRED + stock released. | CONFIRMED or EXPIRED | Released only on decline |
| **Pay Tx 1** wins; expiry worker runs between Tx 1 and Tx 2 | Reservation is PAYMENT_PENDING (not HELD). Expiry worker skips. Tx 2 applies the charge result normally. | Determined by charge result | Correct in all branches |
| Two workers race (payment.check runs twice) | Both read payment row. One finds `status = PENDING`, proceeds. The other finds `status ≠ PENDING` after the first commits, skips. | Determined by first worker | Released at most once |

---

## Why stock is never double-released

Stock is only released in two places, both guarded:

1. `applyPaymentResult` / `applyResult` — only when `holdExpired = true` AND
   `mockStatus ∈ {DECLINED, INVALID_CARD, FAILED}`. Requires the payment row to be `PENDING`
   at the time the transaction runs. Once the payment is settled, the idempotency guard
   prevents a second run from touching stock.

2. `expireSingle` — only when `status = HELD AND expiresAt <= now`. Once the row is
   PAYMENT_PENDING (or any other non-HELD status), this path skips entirely.

These two paths are mutually exclusive by the status guards, and both are inside transactions
that hold `FOR UPDATE` locks on the deal and reservation rows. There is no code path that
calls both in the same execution, and there is no state in which both guards can pass
simultaneously.

---

## What is not handled

| Gap | Current behaviour | AGENTS.md disposition |
|---|---|---|
| Mock never returns a final result | Payment stays PAYMENT_PENDING indefinitely; `needs_review = true` after grace period | "If it never gives a final result, keep units held and set `needs_review`." — intentional |
| `needs_review` surfaced to staff | Flag is set in the database but no staff UI or alert exists | Not in Must scope |
| Payment approved after deal has ended | CONFIRMED regardless — existing holds survive a deal ending (AGENTS.md §18 assumption) | Intentional |
