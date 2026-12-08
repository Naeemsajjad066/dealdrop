/**
 * Formatting helpers for the staff Deals table and mobile cards.
 */

export interface FormattedSchedule {
  dateLine: string;
  timeLine: string | null;
}

function formatDateOnly(date: Date, includeYear = true): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(includeYear ? { year: 'numeric' } : {}),
  }).format(date);
}

function formatTimeOnly(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Format a deal's Go-live and Ends timestamps into a compact 2-line schedule:
 * - Same day:   line 1 = "7 Dec 2026", line 2 = "3:50 PM – 4:51 PM"
 * - Multi-day:  line 1 = "6 Dec – 7 Dec 2026", line 2 = "11:02 AM – 11:02 AM"
 * - Single end: line 1 = "7 Dec 2026", line 2 = "3:50 PM"
 */
export function formatDealSchedule(
  goLiveAt: string | null | undefined,
  endAt: string | null | undefined,
): FormattedSchedule | null {
  const start = goLiveAt ? new Date(goLiveAt) : null;
  const end = endAt ? new Date(endAt) : null;
  const validStart = start && !Number.isNaN(start.getTime()) ? start : null;
  const validEnd = end && !Number.isNaN(end.getTime()) ? end : null;

  if (!validStart && !validEnd) return null;

  if (validStart && validEnd) {
    if (isSameLocalDay(validStart, validEnd)) {
      return {
        dateLine: formatDateOnly(validStart, true),
        timeLine: `${formatTimeOnly(validStart)} – ${formatTimeOnly(validEnd)}`,
      };
    }

    const sameYear = validStart.getFullYear() === validEnd.getFullYear();
    return {
      dateLine: `${formatDateOnly(validStart, !sameYear)} – ${formatDateOnly(validEnd, true)}`,
      timeLine: `${formatTimeOnly(validStart)} – ${formatTimeOnly(validEnd)}`,
    };
  }

  const single = (validStart ?? validEnd)!;
  return {
    dateLine: formatDateOnly(single, true),
    timeLine: formatTimeOnly(single),
  };
}

/**
 * Uppercase 8-character short ID for display under deal title.
 */
export function getShortDealId(id: string): string {
  return id.slice(0, 8).toUpperCase();
}
