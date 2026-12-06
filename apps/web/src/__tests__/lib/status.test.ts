import { describe, it, expect } from 'vitest';
import { getDealActions } from '@/lib/status';

const MANAGER_ID = 'manager-1';
const OTHER_MANAGER_ID = 'manager-2';
const ADMIN_ID = 'admin-1';

const admin = { id: ADMIN_ID, role: 'ADMIN' as const };
const ownerManager = { id: MANAGER_ID, role: 'DEAL_MANAGER' as const };
const otherManager = { id: OTHER_MANAGER_ID, role: 'DEAL_MANAGER' as const };

function deal(status: Parameters<typeof getDealActions>[0]['status']) {
  return { status, ownerId: MANAGER_ID };
}

describe('getDealActions', () => {
  describe('DRAFT', () => {
    it('gives owner manager edit/schedule/delete', () => {
      const a = getDealActions(deal('DRAFT'), ownerManager);
      expect(a.has('edit')).toBe(true);
      expect(a.has('schedule')).toBe(true);
      expect(a.has('delete')).toBe(true);
      expect(a.has('end')).toBe(false);
      expect(a.has('adjustStock')).toBe(false);
    });

    it('gives admin edit/schedule/delete', () => {
      const a = getDealActions(deal('DRAFT'), admin);
      expect(a.has('edit')).toBe(true);
      expect(a.has('schedule')).toBe(true);
      expect(a.has('delete')).toBe(true);
    });

    it('gives other manager view only', () => {
      const a = getDealActions(deal('DRAFT'), otherManager);
      expect(a.has('edit')).toBe(false);
      expect(a.has('view')).toBe(true);
    });
  });

  describe('SCHEDULED', () => {
    it('gives owner manager unschedule only', () => {
      const a = getDealActions(deal('SCHEDULED'), ownerManager);
      expect(a.has('unschedule')).toBe(true);
      expect(a.has('edit')).toBe(false);
      expect(a.has('delete')).toBe(false);
    });

    it('gives admin unschedule', () => {
      expect(getDealActions(deal('SCHEDULED'), admin).has('unschedule')).toBe(true);
    });

    it('gives other manager view only', () => {
      expect(getDealActions(deal('SCHEDULED'), otherManager).has('unschedule')).toBe(false);
    });
  });

  describe('LIVE', () => {
    it('gives owner manager end only', () => {
      const a = getDealActions(deal('LIVE'), ownerManager);
      expect(a.has('end')).toBe(true);
      expect(a.has('adjustStock')).toBe(false);
    });

    it('gives admin end + adjustStock', () => {
      const a = getDealActions(deal('LIVE'), admin);
      expect(a.has('end')).toBe(true);
      expect(a.has('adjustStock')).toBe(true);
    });

    it('gives other manager view only', () => {
      const a = getDealActions(deal('LIVE'), otherManager);
      expect(a.has('end')).toBe(false);
      expect(a.has('adjustStock')).toBe(false);
    });
  });

  describe('SOLD_OUT', () => {
    it('behaves the same as LIVE', () => {
      expect(getDealActions(deal('SOLD_OUT'), ownerManager).has('end')).toBe(true);
      expect(getDealActions(deal('SOLD_OUT'), admin).has('adjustStock')).toBe(true);
      expect(getDealActions(deal('SOLD_OUT'), otherManager).has('end')).toBe(false);
    });
  });

  describe('ENDED', () => {
    it('gives nobody mutating actions', () => {
      for (const user of [admin, ownerManager, otherManager]) {
        const a = getDealActions(deal('ENDED'), user);
        expect(a.has('edit')).toBe(false);
        expect(a.has('end')).toBe(false);
        expect(a.has('adjustStock')).toBe(false);
        expect(a.has('view')).toBe(true);
      }
    });
  });
});
