/**
 * Pure date-range helpers and presets for DateRangePicker.
 */

const ONE_HOUR_MS = 3_600_000;

/** Date -> "YYYY-MM-DDTHH:mm" in browser local time (what datetime-local expects). */
export function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}`
  );
}

/** datetime-local string -> ISO UTC string. */
export function toISO(localValue: string): string {
  return new Date(localValue).toISOString();
}

/** ISO UTC string -> datetime-local string. */
export function fromISO(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return toLocalInput(d);
}

export const DATE_RANGE_PRESETS = [
  {
    label: 'Last hour',
    getRange: () => ({ from: new Date(Date.now() - ONE_HOUR_MS), to: new Date() }),
  },
  {
    label: 'Today',
    getRange: () => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      return { from: d, to: new Date() };
    },
  },
  {
    label: 'All time',
    getRange: () => ({ from: new Date(0), to: new Date() }),
  },
] as const;

export type DateRangePreset = (typeof DATE_RANGE_PRESETS)[number];

export function validateDateRange(
  fromValue: string,
  toValue: string,
  allowEmpty: boolean,
): string | null {
  if (allowEmpty && !fromValue && !toValue) return null;

  const now = new Date();
  const fromDate = allowEmpty ? (fromValue ? new Date(fromValue) : null) : new Date(fromValue);
  const toDate = allowEmpty ? (toValue ? new Date(toValue) : null) : new Date(toValue);

  if (fromDate && Number.isNaN(fromDate.getTime())) return 'From date is invalid.';
  if (toDate && Number.isNaN(toDate.getTime())) return 'To date is invalid.';
  if (allowEmpty && fromDate && fromDate > now) return 'From date cannot be in the future.';
  if (toDate && toDate > now) return 'To date cannot be in the future.';
  if (fromDate && toDate && fromDate >= toDate) return 'From date must be before To date.';

  return null;
}
