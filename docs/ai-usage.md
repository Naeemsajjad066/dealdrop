# AI Usage

**Tool used:** Kiro (AI agent, Kiro IDE)

Throughout this project I worked with AI as a collaborator — I brought the requirements, discussed design options, challenged outputs, and made the final calls on structure and implementation. AI suggested, I reviewed, and we iterated until the result matched what I had in mind. Every file went through that back-and-forth before it was used.

---

## How the collaboration worked

**Architecture and data model**
I described the core problem — flash deals, concurrent reservations, hold expiry, payment recovery — and discussed options with AI. We went through the tradeoffs between Redis distributed locks and PostgreSQL row locking. I decided on `SELECT ... FOR UPDATE` because it keeps the lock co-located with the data and rolls back automatically on failure. AI then produced the schema and service structure based on that decision.

**Concurrency design**
I asked AI why two concurrent requests could both succeed on a 1-unit deal. It explained that `findUnique` inside a Prisma transaction runs a plain `SELECT` with no lock. I told it to fix that. The result was `packages/db/src/lock.ts` with `$queryRaw` and `FOR UPDATE`. I then raised the deadlock question — what if two transactions lock in opposite orders — and we settled on the lock-order rule (deal before reservation) as the solution.

**Payment flow**
I described the timeout scenario: the API calls the payment service, it takes 10 seconds, the API crashes. I asked how to recover without double-charging. We worked through the 3-step design together — commit the reservation state before the HTTP call, call with no lock held, apply the result after. I tested it using the timeout card (`4000 0000 0000 0119`) and confirmed the Worker recovered the payment correctly.

**Payment check grace period**
After testing I noticed that the Worker was marking timed-out payments as `FAILED` immediately on the first poll, before the mock had time to resolve them. I brought this up and we added the `PAYMENT_GRACE_MS` window. I set the default to 60 seconds based on the mock's 15-second resolution time and some buffer.

**Transaction ordering bug in payment.check**
I tested the FAILED path and saw the payment status was not updating in the database. I traced it and found the idempotency guard (`payment.status !== 'PENDING'`) was running before the FAILED update, so it skipped everything. I told AI what I found and we moved the FAILED update to before the transaction.

**Authorization — 403 vs 404**
I reviewed the policy files and noticed ownership failures returned `403`. I flagged that this leaks whether a reservation exists. We changed it to `404` so a customer probing other users' IDs gets the same response as a non-existent resource.

**Load test**
I specified what the script needed to simulate — 1,000 users, double-submits, retries — and what the output should prove. AI produced the structure and I adjusted the assertions and the double-submit rate after running it a few times and looking at the output.

**Real-time updates (SSE)**
I asked which of WebSockets, webhooks, or SSE fit the app best given free-tier Render/Vercel hosting. AI explained webhooks are server-to-server and irrelevant here, and that SSE wins over WebSockets because the app only needs server-to-browser push, the Express server needs no structural change, and `EventSource` reconnects natively when the free instance sleeps. I had it write `docs/sse-realtime.md` first so the implementation followed a fixed contract and build order. During implementation I caught two design points: staff reservation lists watch other users' reservations, which the per-user reservation channel cannot cover, so that list keeps its original fast polling instead of slowing to the SSE background rate; and the checkout screen keeps its 2-second poll during `PAYMENT_PENDING` because that window is outcome-critical.
