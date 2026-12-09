export const AUTH_ERROR_CODES = {
  RATE_LIMITED: 'RATE_LIMITED',
  FORBIDDEN: 'FORBIDDEN',
  CONFLICT: 'CONFLICT',
} as const;

export const AUTH_MESSAGES = {
  ACCOUNT_DEACTIVATED: 'Your account has been deactivated. Contact your administrator.',
  EMAIL_ALREADY_REGISTERED: 'That email is already registered.',
} as const;
