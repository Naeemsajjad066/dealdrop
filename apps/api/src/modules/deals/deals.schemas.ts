import { z } from 'zod';

/**
 * Schema for creating a new deal (DRAFT state)
 * Deal managers create deals, admins can create for any manager
 */
export const createDealSchema = z.object({
  body: z.object({
    title: z.string().min(1).max(200).trim(),
    description: z.string().min(1).max(2000).trim(),
    imageUrl: z.string().min(1).max(500).trim(),
    originalPrice: z.number().int().positive(),
    dealPrice: z.number().int().positive(),
    initialStock: z.number().int().positive(),
    perCustomerLimit: z.number().int().positive(),
    holdSeconds: z.number().int().positive(),
  }).refine(data => data.dealPrice < data.originalPrice, {
    message: 'Deal price must be less than original price',
    path: ['dealPrice'],
  }),
});

/**
 * Schema for updating a deal (only allowed in DRAFT state)
 * Cannot edit once scheduled or live
 */
export const updateDealSchema = z.object({
  params: z.object({
    id: z.guid(),
  }),
  body: z.object({
    title: z.string().min(1).max(200).trim().optional(),
    description: z.string().min(1).max(2000).trim().optional(),
    imageUrl: z.string().min(1).max(500).trim().optional(),
    originalPrice: z.number().int().positive().optional(),
    dealPrice: z.number().int().positive().optional(),
    initialStock: z.number().int().positive().optional(),
    perCustomerLimit: z.number().int().positive().optional(),
    holdSeconds: z.number().int().positive().optional(),
  }).refine(data => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  }).refine(
    data => {
      // If both prices provided, dealPrice must be less than originalPrice
      if (data.dealPrice !== undefined && data.originalPrice !== undefined) {
        return data.dealPrice < data.originalPrice;
      }
      return true;
    },
    {
      message: 'Deal price must be less than original price',
      path: ['dealPrice'],
    }
  ),
});

/**
 * Schema for scheduling a deal (sets goLiveAt and endAt)
 * Transitions from DRAFT to SCHEDULED
 */
export const scheduleDealSchema = z.object({
  params: z.object({
    id: z.guid(),
  }),
  body: z.object({
    goLiveAt: z.string().datetime(),
    endAt: z.string().datetime(),
  }).refine(data => new Date(data.endAt) > new Date(data.goLiveAt), {
    message: 'End time must be after go-live time',
    path: ['endAt'],
  }).refine(data => new Date(data.goLiveAt) > new Date(), {
    message: 'Go-live time must be in the future',
    path: ['goLiveAt'],
  }),
});

/**
 * Schema for getting a deal by ID
 */
export const dealIdSchema = z.object({
  params: z.object({
    id: z.guid(),
  }),
});

/**
 * Schema for admin stock adjustment
 * Allows manual stock changes with audit trail
 */
export const adjustStockSchema = z.object({
  params: z.object({
    id: z.guid(),
  }),
  body: z.object({
    delta: z.number().int().refine(val => val !== 0, {
      message: 'Delta must be non-zero',
    }),
    reason: z.string().min(1).max(500).trim(),
  }),
});

// Infer types
export type CreateDealInput = z.infer<typeof createDealSchema>['body'];
export type UpdateDealInput = z.infer<typeof updateDealSchema>['body'];
export type ScheduleDealInput = z.infer<typeof scheduleDealSchema>['body'];
export type AdjustStockInput = z.infer<typeof adjustStockSchema>['body'];

/**
 * Schema for GET /deals query parameters
 */
export const listDealsSchema = z.object({
  query: z.object({
    status: z.enum(['DRAFT', 'SCHEDULED', 'LIVE', 'SOLD_OUT', 'ENDED']).optional(),
    q: z.string().max(200).trim().optional(),
    owner: z.enum(['all', 'mine']).optional(),
    sortBy: z.enum(['schedule', 'price', 'stock', 'createdAt']).optional(),
    sortDir: z.enum(['asc', 'desc']).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
});

/**
 * Schema for GET /deals/:id/ledger?page=&limit=
 */
export const dealLedgerSchema = z.object({
  params: z.object({
    id: z.guid(),
  }),
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }).optional(),
});

/**
 * Schema for GET /deals/:id/analytics?from=&to=
 */
export const dealAnalyticsSchema = z.object({
  params: z.object({
    id: z.guid(),
  }),
  query: z.object({
    from: z.string().datetime({ message: 'from must be a valid ISO 8601 datetime' }).optional(),
    to:   z.string().datetime({ message: 'to must be a valid ISO 8601 datetime' }).optional(),
  }),
});

export type DealAnalyticsQuery = z.infer<typeof dealAnalyticsSchema>['query'];
