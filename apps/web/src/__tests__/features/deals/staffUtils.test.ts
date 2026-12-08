import { describe, it, expect } from 'vitest';
import { formatDealSchedule, getShortDealId } from '@/features/deals/staffUtils';

describe('staffUtils', () => {
  it('returns short uppercase 8-char ID', () => {
    expect(getShortDealId('3a4fd427-9cde-455c-894d-b685b6d47b9a')).toBe('3A4FD427');
  });

  it('returns null when both schedule timestamps are missing', () => {
    expect(formatDealSchedule(null, null)).toBeNull();
  });

  it('formats same-day schedule without seconds across 2 lines', () => {
    const res = formatDealSchedule('2026-12-07T08:00:00.000Z', '2026-12-07T09:30:00.000Z');
    expect(res).not.toBeNull();
    expect(res!.dateLine).toMatch(/^\d{1,2} [A-Z][a-z]{2} 2026$/);
    expect(res!.timeLine).toMatch(/^\d{1,2}:\d{2} (AM|PM) – \d{1,2}:\d{2} (AM|PM)$/);
  });

  it('formats multi-day schedule with both dates on line 1', () => {
    const res = formatDealSchedule('2026-12-06T06:00:00.000Z', '2026-12-08T10:00:00.000Z');
    expect(res).not.toBeNull();
    expect(res!.dateLine).toContain('–');
    expect(res!.timeLine).toMatch(/^\d{1,2}:\d{2} (AM|PM) – \d{1,2}:\d{2} (AM|PM)$/);
  });
});
