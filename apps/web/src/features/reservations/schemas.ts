/**
 * Zod schemas for reservation forms.
 * modules.md 7.1 (reserveSchema)
 */
import { z } from 'zod';

/** Reserve form — quantity must be a positive integer. */
export const reserveSchema = z.object({
  quantity: z
    .number({ invalid_type_error: 'Quantity must be a number.' })
    .int('Quantity must be a whole number.')
    .min(1, 'Minimum quantity is 1.'),
});

export type ReserveFormValues = z.infer<typeof reserveSchema>;
