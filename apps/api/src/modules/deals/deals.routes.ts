import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/session.js';
import { checkOrigin } from '../../middleware/origin.js';
import { requireAdmin } from '../../policies/user.policy.js';
import { requireDealManager, requireDealOwnership } from '../../policies/deal.policy.js';
import {
  listDealsSchema,
  createDealSchema,
  updateDealSchema,
  scheduleDealSchema,
  dealIdSchema,
  adjustStockSchema,
  dealLedgerSchema,
  dealAnalyticsSchema,
} from './deals.schemas.js';
import {
  listDeals,
  getDeal,
  createDeal,
  updateDeal,
  scheduleDeal,
  unscheduleDeal,
  endDeal,
  deleteDeal,
  adjustStock,
  getDealLedger,
  getDealReconciliation,
  getDealAnalytics,
} from './deals.controller.js';

const router = Router();

/**
 * @swagger
 * /deals:
 *   get:
 *     summary: List deals
 *     description: >
 *       Customers never see DRAFT deals (even with ?status=DRAFT).
 *       ADMIN and DEAL_MANAGER see all statuses.
 *     tags: [Deals]
 *     parameters:
 *       - name: status
 *         in: query
 *         required: false
 *         schema:
 *           $ref: '#/components/schemas/DealStatus'
 *         description: Filter by deal status
 *     responses:
 *       200:
 *         description: Array of deals
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 deals:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Deal'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
router.get('/', requireAuth, validate(listDealsSchema), listDeals);

/**
 * @swagger
 * /deals/{id}:
 *   get:
 *     summary: Get a single deal by ID
 *     tags: [Deals]
 *     parameters:
 *       - $ref: '#/components/parameters/DealId'
 *     responses:
 *       200:
 *         description: Deal object
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 deal:
 *                   $ref: '#/components/schemas/Deal'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
router.get('/:id', requireAuth, validate(dealIdSchema), getDeal);

/**
 * @swagger
 * /deals:
 *   post:
 *     summary: Create a deal in DRAFT state (ADMIN or DEAL_MANAGER)
 *     description: >
 *       The authenticated user becomes the deal owner.
 *       goLiveAt and endAt are null until the deal is scheduled.
 *       All prices are integers in the smallest currency unit (cents).
 *     tags: [Deals]
 *     parameters:
 *       - $ref: '#/components/parameters/OriginHeader'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateDealBody'
 *     responses:
 *       201:
 *         description: Deal created in DRAFT state
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 deal:
 *                   $ref: '#/components/schemas/Deal'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
router.post(
  '/',
  requireAuth,
  checkOrigin,
  requireDealManager,
  validate(createDealSchema),
  createDeal
);

/**
 * @swagger
 * /deals/{id}:
 *   patch:
 *     summary: Update a deal (DRAFT state only)
 *     description: >
 *       All fields are optional but at least one must be provided.
 *       Only allowed while the deal is in DRAFT state.
 *       DEAL_MANAGER can only edit their own deals; ADMIN can edit any.
 *     tags: [Deals]
 *     parameters:
 *       - $ref: '#/components/parameters/DealId'
 *       - $ref: '#/components/parameters/OriginHeader'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateDealBody'
 *     responses:
 *       200:
 *         description: Updated deal object
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 deal:
 *                   $ref: '#/components/schemas/Deal'
 *       400:
 *         description: Validation error or deal not in DRAFT state
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             examples:
 *               validationError:
 *                 summary: Empty body
 *                 value:
 *                   error:
 *                     code: VALIDATION_ERROR
 *                     message: At least one field must be provided
 *               invalidState:
 *                 summary: Not in DRAFT
 *                 value:
 *                   error:
 *                     code: INVALID_STATE
 *                     message: Cannot edit deal after it has been scheduled
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
router.patch(
  '/:id',
  requireAuth,
  checkOrigin,
  requireDealManager,
  requireDealOwnership(['DRAFT']),
  validate(updateDealSchema),
  updateDeal
);

/**
 * @swagger
 * /deals/{id}/schedule:
 *   post:
 *     summary: Schedule a deal (DRAFT → SCHEDULED)
 *     description: >
 *       Sets goLiveAt and endAt and transitions to SCHEDULED.
 *       Enqueues BullMQ jobs: deal.go-live (fires at goLiveAt) and
 *       deal.end (fires at endAt).
 *       goLiveAt must be in the future; endAt must be after goLiveAt.
 *     tags: [Deals]
 *     parameters:
 *       - $ref: '#/components/parameters/DealId'
 *       - $ref: '#/components/parameters/OriginHeader'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ScheduleDealBody'
 *     responses:
 *       200:
 *         description: Deal is now SCHEDULED
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 deal:
 *                   $ref: '#/components/schemas/Deal'
 *       400:
 *         description: Validation error or invalid state transition
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             examples:
 *               pastDate:
 *                 summary: goLiveAt in the past
 *                 value:
 *                   error:
 *                     code: VALIDATION_ERROR
 *                     message: Go-live time must be in the future
 *               endBeforeGo:
 *                 summary: endAt before goLiveAt
 *                 value:
 *                   error:
 *                     code: VALIDATION_ERROR
 *                     message: End time must be after go-live time
 *               invalidState:
 *                 summary: Not in DRAFT
 *                 value:
 *                   error:
 *                     code: INVALID_STATE
 *                     message: Cannot schedule deal from LIVE state
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
router.post(
  '/:id/schedule',
  requireAuth,
  checkOrigin,
  requireDealManager,
  requireDealOwnership(['DRAFT']),
  validate(scheduleDealSchema),
  scheduleDeal
);

/**
 * @swagger
 * /deals/{id}/unschedule:
 *   post:
 *     summary: Unschedule a deal (SCHEDULED → DRAFT)
 *     description: >
 *       Clears goLiveAt and endAt, removes the queued BullMQ jobs,
 *       and returns the deal to DRAFT so it can be edited again.
 *     tags: [Deals]
 *     parameters:
 *       - $ref: '#/components/parameters/DealId'
 *       - $ref: '#/components/parameters/OriginHeader'
 *     responses:
 *       200:
 *         description: Deal returned to DRAFT
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 deal:
 *                   $ref: '#/components/schemas/Deal'
 *       400:
 *         $ref: '#/components/responses/InvalidState'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
router.post(
  '/:id/unschedule',
  requireAuth,
  checkOrigin,
  requireDealManager,
  requireDealOwnership(['SCHEDULED']),
  validate(dealIdSchema),
  unscheduleDeal
);

/**
 * @swagger
 * /deals/{id}/end:
 *   post:
 *     summary: End a deal early (LIVE or SOLD_OUT → ENDED)
 *     description: >
 *       Manual early termination. ENDED is a terminal state — no further
 *       transitions are possible. Worker will also end deals automatically
 *       at their endAt time.
 *     tags: [Deals]
 *     parameters:
 *       - $ref: '#/components/parameters/DealId'
 *       - $ref: '#/components/parameters/OriginHeader'
 *     responses:
 *       200:
 *         description: Deal is now ENDED
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 deal:
 *                   $ref: '#/components/schemas/Deal'
 *       400:
 *         $ref: '#/components/responses/InvalidState'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
router.post(
  '/:id/end',
  requireAuth,
  checkOrigin,
  requireDealManager,
  requireDealOwnership(['LIVE', 'SOLD_OUT']),
  validate(dealIdSchema),
  endDeal
);

/**
 * @swagger
 * /deals/{id}:
 *   delete:
 *     summary: Delete a deal (DRAFT state only)
 *     description: Permanently removes the deal. Only possible while still in DRAFT.
 *     tags: [Deals]
 *     parameters:
 *       - $ref: '#/components/parameters/DealId'
 *       - $ref: '#/components/parameters/OriginHeader'
 *     responses:
 *       204:
 *         description: Deleted — no content
 *       400:
 *         $ref: '#/components/responses/InvalidState'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
router.delete(
  '/:id',
  requireAuth,
  checkOrigin,
  requireDealManager,
  requireDealOwnership(['DRAFT']),
  validate(dealIdSchema),
  deleteDeal
);

/**
 * @swagger
 * /deals/{id}/adjust-stock:
 *   post:
 *     summary: Manually adjust available stock (Admin only)
 *     description: >
 *       Applies a positive or negative delta to availableStock and writes
 *       an ADMIN_ADJUSTMENT entry to the stock ledger.
 *       Automatically flips status between LIVE and SOLD_OUT when stock
 *       crosses zero.
 *     tags: [Deals]
 *     parameters:
 *       - $ref: '#/components/parameters/DealId'
 *       - $ref: '#/components/parameters/OriginHeader'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AdjustStockBody'
 *     responses:
 *       200:
 *         description: Updated deal with new stock and potentially new status
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 deal:
 *                   $ref: '#/components/schemas/Deal'
 *       400:
 *         description: Validation error or stock would go negative
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             examples:
 *               zeroDelta:
 *                 summary: delta is zero
 *                 value:
 *                   error:
 *                     code: VALIDATION_ERROR
 *                     message: Delta must be non-zero
 *               negativeStock:
 *                 summary: stock would go below zero
 *                 value:
 *                   error:
 *                     code: INSUFFICIENT_STOCK
 *                     message: Cannot reduce stock by 50. Only 25 available.
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
router.post(
  '/:id/adjust-stock',
  requireAuth,
  checkOrigin,
  requireAdmin,
  validate(adjustStockSchema),
  adjustStock
);

/**
 * @swagger
 * /deals/{id}/ledger:
 *   get:
 *     summary: Get the stock ledger for a deal
 *     description: >
 *       Returns all ledger entries in chronological order (createdAt ASC).
 *       Accessible by ADMIN or the DEAL_MANAGER who owns the deal.
 *       actor is null for system/worker entries.
 *       reservation is null for ADMIN_ADJUSTMENT entries.
 *     tags: [Deals]
 *     parameters:
 *       - $ref: '#/components/parameters/DealId'
 *     responses:
 *       200:
 *         description: Ledger entries array
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ledger:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/LedgerEntry'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
router.get(
  '/:id/ledger',
  requireAuth,
  validate(dealLedgerSchema),
  requireDealOwnership(),
  getDealLedger
);

/**
 * @swagger
 * /deals/{id}/reconciliation:
 *   get:
 *     summary: Reconciliation report for a deal
 *     description: >
 *       Proves: initialStock + SUM(all ledger deltas) === availableStock.
 *       The balanced field is true when the equation holds.
 *       Accessible by ADMIN or the owning DEAL_MANAGER.
 *     tags: [Deals]
 *     parameters:
 *       - $ref: '#/components/parameters/DealId'
 *     responses:
 *       200:
 *         description: Reconciliation report
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 report:
 *                   $ref: '#/components/schemas/ReconciliationReport'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
router.get(
  '/:id/reconciliation',
  requireAuth,
  requireDealOwnership(),
  getDealReconciliation
);

/**
 * @swagger
 * /deals/{id}/analytics:
 *   get:
 *     summary: Per-deal performance analytics
 *     description: >
 *       Returns conversion rate, expired-hold rate, payment failure rate,
 *       revenue figures and time-to-sell-out for a deal.
 *       Accessible by ADMIN or the owning DEAL_MANAGER.
 *       Date range defaults to full deal lifetime when omitted.
 *     tags: [Deals]
 *     parameters:
 *       - $ref: '#/components/parameters/DealId'
 *       - name: from
 *         in: query
 *         required: false
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Start of range (ISO 8601, defaults to deal createdAt)
 *       - name: to
 *         in: query
 *         required: false
 *         schema:
 *           type: string
 *           format: date-time
 *         description: End of range (ISO 8601, defaults to now)
 *     responses:
 *       200:
 *         description: Analytics object
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 analytics:
 *                   type: object
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
router.get(
  '/:id/analytics',
  requireAuth,
  validate(dealAnalyticsSchema),
  requireDealOwnership(),
  getDealAnalytics
);

export default router;
