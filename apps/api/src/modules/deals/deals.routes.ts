import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/session.js';
import { checkOrigin } from '../../middleware/origin.js';
import { requireAdmin } from '../../policies/user.policy.js';
import { requireDealManager, requireDealOwnership } from '../../policies/deal.policy.js';
import {
  createDealSchema,
  updateDealSchema,
  scheduleDealSchema,
  dealIdSchema,
  adjustStockSchema,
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
} from './deals.controller.js';

const router = Router();

// ─── Public (authenticated) routes ───────────────────────────────────────────
// Customers and staff can browse deals

// GET /deals - list all deals (optional ?status= filter)
router.get('/', requireAuth, listDeals);

// GET /deals/:id - get single deal
router.get('/:id', requireAuth, validate(dealIdSchema), getDeal);

// ─── Deal manager routes ──────────────────────────────────────────────────────
// DEAL_MANAGER or ADMIN only

// POST /deals - create a new deal in DRAFT
router.post(
  '/',
  requireAuth,
  checkOrigin,
  requireDealManager,
  validate(createDealSchema),
  createDeal
);

// PATCH /deals/:id - update deal (DRAFT only, owner or admin)
router.patch(
  '/:id',
  requireAuth,
  checkOrigin,
  requireDealManager,
  requireDealOwnership(['DRAFT']),
  validate(updateDealSchema),
  updateDeal
);

// POST /deals/:id/schedule - schedule deal (DRAFT -> SCHEDULED)
router.post(
  '/:id/schedule',
  requireAuth,
  checkOrigin,
  requireDealManager,
  requireDealOwnership(['DRAFT']),
  validate(scheduleDealSchema),
  scheduleDeal
);

// POST /deals/:id/unschedule - unschedule deal (SCHEDULED -> DRAFT)
router.post(
  '/:id/unschedule',
  requireAuth,
  checkOrigin,
  requireDealManager,
  requireDealOwnership(['SCHEDULED']),
  validate(dealIdSchema),
  unscheduleDeal
);

// POST /deals/:id/end - end deal early (LIVE or SOLD_OUT -> ENDED)
router.post(
  '/:id/end',
  requireAuth,
  checkOrigin,
  requireDealManager,
  requireDealOwnership(['LIVE', 'SOLD_OUT']),
  validate(dealIdSchema),
  endDeal
);

// DELETE /deals/:id - delete deal (DRAFT only)
router.delete(
  '/:id',
  requireAuth,
  checkOrigin,
  requireDealManager,
  requireDealOwnership(['DRAFT']),
  validate(dealIdSchema),
  deleteDeal
);

// POST /deals/:id/adjust-stock - admin manually adjusts stock (audit trail)
router.post(
  '/:id/adjust-stock',
  requireAuth,
  checkOrigin,
  requireAdmin,
  validate(adjustStockSchema),
  adjustStock
);

// GET /deals/:id/ledger - stock ledger (Admin or deal owner)
router.get(
  '/:id/ledger',
  requireAuth,
  requireDealOwnership(),
  getDealLedger
);

// GET /deals/:id/reconciliation - reconciliation report (Admin or deal owner)
router.get(
  '/:id/reconciliation',
  requireAuth,
  requireDealOwnership(),
  getDealReconciliation
);

export default router;
