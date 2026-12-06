/**
 * Time helpers.
 *
 * The server offset is a single global value computed by useServerTime and
 * stored here so any part of the app can read it without prop-drilling.
 */

let serverOffset = 0; // milliseconds: serverNow - clientNow

export function setServerOffset(offsetMs: number): void {
  serverOffset = offsetMs;
}

export function getServerOffset(): number {
  return serverOffset;
}

/** Returns the current time adjusted by the latest server offset. */
export function serverNow(): number {
  return Date.now() + serverOffset;
}

/** Parse an ISO string into milliseconds remaining, using server-adjusted time. */
export function msUntil(isoString: string): number {
  return new Date(isoString).getTime() - serverNow();
}

/** Break milliseconds into display parts. All values are floored and non-negative. */
export interface CountdownParts {
  remainingMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isDone: boolean;
}

export function msToParts(ms: number): CountdownParts {
  const remaining = Math.max(0, ms);
  const totalSeconds = Math.floor(remaining / 1000);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const totalHours = Math.floor(totalMinutes / 60);
  const hours = totalHours % 24;
  const days = Math.floor(totalHours / 24);

  return {
    remainingMs: remaining,
    days,
    hours,
    minutes,
    seconds,
    isDone: remaining === 0,
  };
}

/** Format seconds as "MM:SS" for compact display. */
export function formatMMSS(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
