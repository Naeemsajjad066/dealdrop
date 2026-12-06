/**
 * Zod schema for the payment form.
 * modules.md 8.1 · requirements.md 7.5
 */
import { z } from 'zod';
import { digitsOnly } from './cardFormat';

export const cardSchema = z.object({
  cardNumber: z
    .string()
    .min(1, 'Card number is required.')
    .transform(digitsOnly)
    .pipe(
      z
        .string()
        .min(13, 'Card number must be at least 13 digits.')
        .max(16, 'Card number must be at most 16 digits.'),
    ),
});

export type CardFormValues = z.infer<typeof cardSchema>;
