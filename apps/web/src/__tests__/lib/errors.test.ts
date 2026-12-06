import { describe, it, expect } from 'vitest';
import { getErrorMessage, ERROR_MESSAGES } from '@/lib/errors';
import { ApiError } from '@/api/http';

describe('getErrorMessage', () => {
  it('maps every code in the error matrix', () => {
    for (const code of Object.keys(ERROR_MESSAGES)) {
      const err = new ApiError(400, code, 'raw server message');
      expect(getErrorMessage(err)).toBe(ERROR_MESSAGES[code]);
    }
  });

  it('falls back gracefully for unknown codes', () => {
    const err = new ApiError(400, 'UNKNOWN_CODE', 'raw');
    expect(getErrorMessage(err)).toBeTruthy();
  });

  it('handles non-ApiError values', () => {
    expect(getErrorMessage(new Error('boom'))).toBe(ERROR_MESSAGES.INTERNAL_ERROR);
    expect(getErrorMessage('string error')).toBe(ERROR_MESSAGES.INTERNAL_ERROR);
    expect(getErrorMessage(null)).toBe(ERROR_MESSAGES.INTERNAL_ERROR);
  });
});
