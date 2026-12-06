# DealDrop – Intern Assignment Brief

Nov 27, 2026 · @Asif

## Overview

You will build **DealDrop**, a flash-deal reservation platform, in 4 working days. Deals with limited stock go live at a set time, customers rush to reserve them, and the system must never sell more units than exist.

This assignment evaluates how you think, not just what you ship. We will look at your design decisions, how you handle concurrency and failure, the quality of your code, and how clearly you explain your trade-offs.

**The scope is intentionally larger than 4 days.** Requirements are tagged **Must** (the pass bar), **Should** (expected from strong submissions) and **Could** (stretch). A solid, well-tested set of Must items beats a half-working version of everything. Choosing what to build and what to skip, and explaining why, is part of the evaluation.

You may use any of the stacks you trained on: MERN, MEAN, or .NET. Ask questions early. Clarifying questions on Day 1 are encouraged and count in your favour.

## Background: how a flash deal works

A flash deal is a limited-quantity offer that goes live at an exact time, for example "50 headphones at 60% off, Friday 8:00 PM". Hundreds of people click Reserve in the same second.

A customer's journey looks like this:

1. **Reserve:** the customer claims one or more units. Those units are now on hold for them only, for a limited time (e.g. 10 minutes).
2. **Pay:** the customer pays within the hold time through a simulated checkout (no real money; see Payment below), and the reservation becomes a confirmed order.
3. **Expire or cancel:** if they cancel, or the hold runs out, the units go back into stock for someone else.

This sounds simple, but it hides the problems this assignment is really about:

- **Overselling.** If two requests both read "1 unit left" at the same moment, both may succeed. Stock must never go below zero, no matter how many requests arrive at once.
- **Duplicate requests.** Customers double-click, and networks retry. The same request arriving twice must not create two reservations or two charges.
- **Timing races.** What happens when a payment confirmation arrives at the exact moment a hold expires? Your design must give one clear answer.
- **Unreliable payments.** The payment step can be slow or fail. A failed payment must not lose or duplicate stock.

Your design document should explain how you solve each of these.

## Users, roles and permissions

DealDrop serves one company. Staff manage deals; customers sign up and reserve.

| Action | Admin | Deal Manager | Customer |
|---|---|---|---|
| Manage users and roles | Yes | No | No |
| Create and schedule deals | Yes | Yes | No |
| Edit a deal | Any | Own only, and not once live | No |
| Reserve, pay, cancel | No | No | Own reservations only |
| View reservations | All | On own deals | Own only |
| View stock ledger and analytics | All | Own deals | No |

### Authentication (Must)

- Customers self-register; staff accounts are created by an Admin.
- Passwords hashed with bcrypt or Argon2. Never store or log them in plain text.
- Either secure session cookies (HttpOnly, Secure, SameSite) or short-lived access tokens with refresh tokens. Logout must actually invalidate the session or refresh token.
- Rate-limit the login endpoint to slow down password guessing.
- An Admin can deactivate any account. A deactivated user loses access immediately, including any session already open.
- Seed one user per role so reviewers can log in straight away.

### Authorization (Must)

- Every API endpoint checks permissions on the server. Hiding a button in the UI is good UX but is not security.
- Check the role, the ownership (is this their deal or reservation?) and the state (is the deal already live?). A customer who changes a reservation ID in a request must not be able to see, pay for or cancel someone else's reservation.
- Keep this logic in one clear place (e.g. a policy or guard layer), not scattered through controllers. Explain your approach in the README.
- Unauthorized requests return 403 (or 404 where revealing existence would leak information). Be consistent.

## Functional requirements

### 1. Deal management (Must)

- A deal has a title, description, image, original and deal price, total stock, go-live time, end time, per-customer limit (e.g. max 2 units) and hold duration (e.g. 10 minutes).
- Deals follow a clear lifecycle: **Draft → Scheduled → Live → Sold out → Ended**. Moves between states happen automatically at the right time (go-live, stock reaching zero, end time) or by staff action where it makes sense. Invalid moves are rejected.
- A deal cannot be edited in ways that affect customers once it is Live (e.g. lowering stock below what is already reserved).

### 2. Reservations (Must)

- A customer reserves 1 or more units of a Live deal, up to the per-customer limit. The limit counts active holds plus confirmed orders.
- A reservation is on hold until it is paid, cancelled or expires.
- Expired holds are released by the worker process, and the units return to stock.
- Stock never goes below zero, and no customer exceeds the limit, even under heavy concurrent load. This is the core of the assignment.
- Reserve and pay requests accept an **idempotency key**. Sending the same request twice returns the original result instead of creating a duplicate.
- Decide and document what happens when payment arrives at the exact moment a hold expires.

### 3. Payment (Must)

**You will not integrate a real payment provider or handle real card data.** Instead, you build a small **mock payment service** that behaves like a real one (slow responses, declines, timeouts), so DealDrop's payment handling can be tested properly.

#### How the simulated payment flow works

1. A customer with an active hold clicks **Pay**. DealDrop shows a mock checkout page with the amount and the time left on the hold.
2. The customer enters a test card number. The number decides the outcome (these are our own test numbers, not real cards):

   | Test card number | Result |
   |---|---|
   | `4242 4242 4242 4242` | Approved |
   | `4000 0000 0000 0002` | Declined (insufficient funds) |
   | `4000 0000 0000 0119` | No response for 15 seconds (forces a timeout in DealDrop) |
   | Anything else | Rejected as an invalid card |

3. DealDrop's API sends a charge request to the mock service with the reservation ID, amount and an idempotency key.
4. DealDrop handles the result:
   - **Approved:** the reservation becomes a confirmed order and the ledger is updated.
   - **Declined:** the units stay on hold; the customer may retry until the hold expires.
   - **Timeout:** the payment is marked *pending*. The worker later asks the mock service for the charge status and finishes the job. The customer must never be charged twice, and units must never be released while a payment might still succeed.

#### Mock payment service requirements

- Runs as its own service in `docker compose`, with its own small database or store.
- `POST /charges` creates a charge; `GET /charges/{idempotencyKey}` returns its status. Sending the same idempotency key twice returns the original result and never creates a second charge.
- Configurable through environment variables: response delay, and random decline and timeout rates. The load script uses these random outcomes instead of card numbers.
- DealDrop stores only the last 4 digits of the card, never the full number.
- (Could) The mock service calls a DealDrop webhook when a delayed charge completes, instead of DealDrop polling for it.

### 4. Stock ledger (Must)

Every change to stock (reserve, release, expire, confirm, admin adjustment) is written to an append-only ledger with who, what, when and why. Provide a reconciliation report that proves current stock equals the starting stock plus all ledger entries.

### 5. Customer experience (Must)

- Browse upcoming and live deals, with a countdown to go-live.
- Reserve, see a countdown for your hold, pay, or cancel.
- "My reservations" page with status history.
- Clear messages for sold out, limit reached, hold expired and payment failed.

### 6. Waitlist (Should)

When a deal is sold out, customers can join a first-come, first-served waitlist. When units are released, the next person in line gets a short exclusive window (e.g. 5 minutes) to reserve. If they miss it, the unit moves to the next person. Notify them in-app, or by email using a local test inbox such as Mailpit.

### 7. Real-time updates (Should)

Push live stock levels, go-live countdowns and waitlist offers to the browser using WebSockets or Server-Sent Events, instead of the page polling every second.

### 8. Staff analytics (Should)

Per deal: time to sell out, conversion from reservation to payment, expired-hold rate, payment failure rate, waitlist conversions and the ledger view. Filterable by date range.

### 9. Stretch goals (Could)

- **Virtual waiting room:** at go-live, admit customers in batches instead of all at once.
- **Two API instances:** run two copies of the API behind nginx and show that every guarantee still holds. Anything kept only in one server's memory will break here.
- **Abuse protection:** per-customer and per-IP rate limits on reserve, and detection of one person using several accounts.

## Technical requirements

| Area | Requirement |
|---|---|
| Stack | MERN, MEAN or .NET. Pick one and justify your database choice, especially how it handles concurrent updates. |
| Services | API, worker, mock payment service and frontend run as separate processes. The worker handles expiry, waitlist offers and scheduled state changes (e.g. BullMQ/Redis, RabbitMQ, Hangfire). |
| Frontend | A real UI in React, Angular or Blazor/Razor for both customers and staff. Swagger alone does not count. |
| Startup | `docker compose up` starts everything: API, worker, payment mock, database, Redis, frontend. |
| Seed data | One user per role, 50 customer accounts, and three deals: one scheduled, one live, one sold out. |
| Load script | A script that simulates at least 1,000 customers hitting a 50-unit deal at go-live, with some double-submits and retries, then prints a summary (successful reservations, rejections by reason, final stock). |
| API docs | An OpenAPI/Swagger spec for every endpoint. |
| Tests | An automated concurrency test proving no overselling and no limit breaches; tests for idempotency, hold expiry, the deal state machine and authorization (wrong role, wrong owner, wrong state). |
| Ops basics | A `/health` endpoint, structured logs, and configuration through environment variables. No secrets committed to the repo. |

## Timeline

1. **Day 1, by 1:00 PM:** submit a design document (1–2 pages): architecture diagram, data model, deal state diagram, API list, and how you prevent overselling, duplicates and expiry races. Questions are welcome all morning.
2. **Day 1 afternoon to Day 4:** build, test and document.
3. **Day 4, by 6:00 PM:** final submission.
4. **Day 5:** a 45-minute demo and review session with the evaluation panel.

## Deliverables

- A Git repository with your full commit history. Commit often with meaningful messages; do not squash.
- The design document (and an updated version if your design changed, with a note on what changed and why).
- A README covering: setup, how to run the load script, architecture overview, trade-offs you made, what you would do with more time, and known limitations.
- An AI usage note: which AI tools you used, for what, and what you changed in their output. Using AI is allowed; you must be able to explain every line you submit.

## Demo checklist

In the review session you will be asked to show:

- [ ] Logging in as each role and showing what each can and cannot do, including trying to act on another customer's reservation.
- [ ] Creating and scheduling a deal, and watching it go live automatically.
- [ ] Running the load script against a 50-unit deal: zero oversells, zero limit breaches.
- [ ] The reconciliation report balancing after the load test.
- [ ] A hold expiring and its units returning to stock (and going to the waitlist, if built).
- [ ] Payment declines and timeouts being handled without losing or duplicating stock.
- [ ] The same reserve request sent twice producing only one reservation.

Expect follow-up questions such as: what happens if the worker crashes, how your design behaves with two API servers, and how you would change it for a new requirement given on the spot.

## How you will be evaluated

| Area | Weight | What we look for |
|---|---|---|
| System design and architecture | 25% | Clear components, a sound data model, concurrency handled by design rather than luck |
| Problem solving and thought process | 20% | Quality of questions, reasoning in the design document, clear answers to the timing races |
| Code quality | 20% | Readability, structure, error handling, input validation, a clean policy layer |
| Correctness and testing | 15% | Must items work; the concurrency test genuinely proves correctness |
| Web fundamentals and security | 10% | REST conventions, status codes, auth done properly, no secrets in the repo |
| Communication | 10% | README clarity, honest trade-offs, how well you explain your work in the review |
