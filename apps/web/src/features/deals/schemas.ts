/**
 * Client-side Zod schemas for staff deal forms.
 * Mirror the backend validation from deals.schemas.ts.
 * modules.md 9.3 step 1 · requirements.md 10
 */
import { z } from 'zod';

// ─── Deal form (create + edit) ────────────────────────────────────────────────

export const dealFormSchema = z.object({
  title:            z.string().min(1, 'Title is required.').max(200, 'Max 200 characters.'),
  description:      z.string().min(1, 'Description is required.').max(2000, 'Max 2000 characters.'),
  imageUrl:         z.string().min(1, 'Image is required.').max(500, 'URL too long.'),
  originalPrice:    z.coerce.number().int('Must be a whole number.').positive('Must be positive.'),
  dealPrice:        z.coerce.number().int('Must be a whole number.').positive('Must be positive.'),
  initialStock:     z.coerce.number().int('Must be a whole number.').positive('Must be positive.'),
  perCustomerLimit: z.coerce.number().int('Must be a whole number.').positive('Must be positive.'),
  /** User enters minutes; we convert to seconds before submitting. */
  holdMinutes:      z.coerce.number().int('Must be a whole number.').positive('Must be positive.'),
}).refine((d) => d.dealPrice < d.originalPrice, {
  message: 'Deal price must be less than original price.',
  path: ['dealPrice'],
});

export type DealFormValues = z.infer<typeof dealFormSchema>;

// ─── Schedule ─────────────────────────────────────────────────────────────────

export const scheduleSchema = z.object({
  goLiveAt: z.string().min(1, 'Go-live time is required.'),
  endAt:    z.string().min(1, 'End time is required.'),
}).superRefine((d, ctx) => {
  const goLive = new Date(d.goLiveAt);
  const end    = new Date(d.endAt);
  const now    = new Date();

  if (isNaN(goLive.getTime())) {
    ctx.addIssue({ code: 'custom', path: ['goLiveAt'], message: 'Invalid date.' });
    return;
  }
  if (isNaN(end.getTime())) {
    ctx.addIssue({ code: 'custom', path: ['endAt'], message: 'Invalid date.' });
    return;
  }
  if (goLive <= now) {
    ctx.addIssue({ code: 'custom', path: ['goLiveAt'], message: 'Go-live time must be in the future.' });
  }
  if (end <= goLive) {
    ctx.addIssue({ code: 'custom', path: ['endAt'], message: 'End time must be after go-live time.' });
  }
});

export type ScheduleFormValues = z.infer<typeof scheduleSchema>;

// ─── Adjust stock ─────────────────────────────────────────────────────────────

export const adjustStockSchema = z.object({
  delta:  z.coerce.number().int('Must be a whole number.').refine((n) => n !== 0, 'Delta must be non-zero.'),
  reason: z.string().min(1, 'Reason is required.').max(500, 'Max 500 characters.'),
});

export type AdjustStockFormValues = z.infer<typeof adjustStockSchema>;
