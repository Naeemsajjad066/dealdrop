import { Request, Response, NextFunction } from 'express';
import { dealsService } from './deals.service.js';
import type { DealStatus } from '@prisma/client';

type DealIdParams = { id: string };

/**
 * GET /deals
 * List all deals. Optional ?status= filter.
 * Public for customers (LIVE only), full list for staff.
 */
export async function listDeals(req: Request, res: Response, next: NextFunction) {
  try {
    const status = req.query.status as DealStatus | undefined;
    const deals = await dealsService.listDeals(status);
    res.json({ deals });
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
    const deal = await dealsService.getDealById(req.params.id);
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
