import { Request, Response, NextFunction } from 'express';
import { dealsService } from './deals.service.js';
import type { DealStatus } from '@prisma/client';

type DealIdParams = { id: string };

/**
 * GET /deals
 * List deals with optional status, search (q), owner, sort, and pagination.
 * Public for customers (non-DRAFT), full list for staff.
 */
export async function listDeals(req: Request, res: Response, next: NextFunction) {
  try {
    const isStaff = req.user!.role === 'ADMIN' || req.user!.role === 'DEAL_MANAGER';
    const result = await dealsService.listDeals({
      status: req.query.status as DealStatus | undefined,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      owner: req.query.owner === 'mine' ? 'mine' : 'all',
      sortBy: req.query.sortBy as 'schedule' | 'price' | 'stock' | 'createdAt' | undefined,
      sortDir: req.query.sortDir as 'asc' | 'desc' | undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      userId: req.user!.id,
      isStaff,
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /deals/:id
 * Get a single deal by ID.
 */
export async function getDeal(req: Request<DealIdParams>, res: Response, next: NextFunction) {
  try {
    const deal = await dealsService.getDealById(req.params.id, {
      userId: req.user!.id,
      userRole: req.user!.role,
    });
    res.json({ deal });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /deals
 * Deal manager creates a new deal in DRAFT state.
 */
export async function createDeal(req: Request, res: Response, next: NextFunction) {
  try {
    const deal = await dealsService.createDeal(req.user!.id, req.body);
    res.status(201).json({ deal });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /deals/:id
 * Update a deal (DRAFT state only).
 */
export async function updateDeal(req: Request<DealIdParams>, res: Response, next: NextFunction) {
  try {
    const deal = await dealsService.updateDeal(req.params.id, req.body);
    res.json({ deal });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /deals/:id/schedule
 * Schedule a deal (DRAFT -> SCHEDULED). Sets goLiveAt and endAt.
 */
export async function scheduleDeal(req: Request<DealIdParams>, res: Response, next: NextFunction) {
  try {
    const deal = await dealsService.scheduleDeal(req.params.id, req.body);
    res.json({ deal });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /deals/:id/unschedule
 * Unschedule a deal (SCHEDULED -> DRAFT).
 */
export async function unscheduleDeal(req: Request<DealIdParams>, res: Response, next: NextFunction) {
  try {
    const deal = await dealsService.unscheduleDeal(req.params.id);
    res.json({ deal });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /deals/:id/end
 * End a deal early (LIVE or SOLD_OUT -> ENDED).
 */
export async function endDeal(req: Request<DealIdParams>, res: Response, next: NextFunction) {
  try {
    const deal = await dealsService.endDeal(req.params.id);
    res.json({ deal });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /deals/:id
 * Delete a deal (DRAFT state only).
 */
export async function deleteDeal(req: Request<DealIdParams>, res: Response, next: NextFunction) {
  try {
    await dealsService.deleteDeal(req.params.id);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

/**
 * GET /deals/:id/ledger
 * Get stock ledger for a deal (Admin or deal owner)
 */
export async function getDealLedger(req: Request<DealIdParams>, res: Response, next: NextFunction) {
  try {
    const page = req.query.page ? Number(req.query.page) : undefined;
    const limit = req.query.limit ? Number(req.query.limit) : undefined;
    const result = await dealsService.getLedger(req.params.id, { page, limit });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /deals/:id/reconciliation
 * Reconciliation report — proves initialStock + SUM(delta) === availableStock
 */
export async function getDealReconciliation(req: Request<DealIdParams>, res: Response, next: NextFunction) {
  try {
    const report = await dealsService.getReconciliation(req.params.id);
    res.json({ report });
  } catch (error) {
    next(error);
  }
}
/**
 * GET /deals/:id/analytics
 * Per-deal performance metrics with optional date range.
 * Accessible by ADMIN or the owning DEAL_MANAGER.
 */
export async function getDealAnalytics(req: Request<DealIdParams>, res: Response, next: NextFunction) {
  try {
    const { from, to } = req.query as { from?: string; to?: string };
    const analytics = await dealsService.getAnalytics(req.params.id, from, to);
    res.json({ analytics });
  } catch (error) {
    next(error);
  }
}
/**
 * POST /deals/:id/adjust-stock
 * Admin manually adjusts stock (positive or negative delta).
 * Writes audit trail to ledger.
 */
export async function adjustStock(req: Request<DealIdParams>, res: Response, next: NextFunction) {
  try {
    const deal = await dealsService.adjustStock(req.params.id, req.user!.id, req.body);
    res.json({ deal });
  } catch (error) {
    next(error);
  }
}
