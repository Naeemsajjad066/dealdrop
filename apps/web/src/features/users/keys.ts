/**
 * User query key factory.
 * modules.md 11.1
 */
export const userKeys = {
  all:  ['users'] as const,
  list: () => ['users', 'list'] as const,
};
