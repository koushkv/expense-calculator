import { describe, expect, it } from 'vitest';
import { dueOf, groupBy, monthlySeries, paidOf, statusOf, totals } from '../src/lib/calc';
import { resolveRange } from '../src/lib/dates';
import type { Expense } from '../src/lib/types';

const e = (amount: number, paid: number[], date = '2026-11-10', categoryId = 'c1'): Expense => ({
  id: Math.random().toString(36),
  createdAt: 1,
  updatedAt: 1,
  date,
  title: 't',
  amount,
  categoryId,
  payments: paid.map((p, i) => ({ id: String(i), date, amount: p, method: 'cash' })),
});

describe('payment status', () => {
  it('derives paid / partial / unpaid', () => {
    expect(statusOf(e(100, [100]))).toBe('paid');
    expect(statusOf(e(100, [40, 20]))).toBe('partial');
    expect(paidOf(e(100, [40, 20]))).toBe(60);
    expect(dueOf(e(100, [40, 20]))).toBe(40);
    expect(statusOf(e(100, []))).toBe('unpaid');
    expect(dueOf(e(100, [150]))).toBe(0);
  });
  it('avoids floating point drift', () => {
    expect(dueOf(e(0.3, [0.1, 0.2]))).toBe(0);
    expect(statusOf(e(0.3, [0.1, 0.2]))).toBe('paid');
  });
});

describe('aggregation', () => {
  const list = [e(100, [100], '2026-09-01', 'a'), e(50, [], '2026-11-02', 'b'), e(30, [10], '2026-11-03', 'a')];
  it('totals', () => {
    expect(totals(list)).toEqual({ total: 180, paid: 110, due: 70, count: 3 });
  });
  it('groups and sorts by total', () => {
    const g = groupBy(list, (x) => x.categoryId);
    expect(g.map((x) => [x.key, x.total])).toEqual([
      ['a', 130],
      ['b', 50],
    ]);
  });
  it('fills empty months', () => {
    const m = monthlySeries(list, { endMonth: '2026-11' });
    expect(m.map((x) => [x.key, x.total])).toEqual([
      ['2026-09', 100],
      ['2026-10', 0],
      ['2026-11', 80],
    ]);
  });
});

describe('date ranges', () => {
  it('resolves presets', () => {
    expect(resolveRange({ preset: 'this-month' }, '2026-02-14')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(resolveRange({ preset: 'last-month' }, '2026-01-10')).toEqual({ from: '2025-12-01', to: '2025-12-31' });
    expect(resolveRange({ preset: 'last-30' }, '2026-03-30')).toEqual({ from: '2026-03-01', to: '2026-03-30' });
    expect(resolveRange({ preset: 'all' })).toEqual({});
  });
});
