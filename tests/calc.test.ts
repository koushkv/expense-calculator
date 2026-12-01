import { describe, expect, it } from 'vitest';
import { dueOf, groupBy, hasBalance, monthlyTotals, paidOf, paymentSummary, sortNewest, statusOf, totals } from '../src/lib/calc';
import { resolveRange, today } from '../src/lib/dates';
import type { Expense } from '../src/lib/types';

let n = 0;
const e = (amount: number, date = '2026-11-10', categoryId = 'c1'): Expense => ({
  id: `e${n++}`,
  createdAt: n,
  updatedAt: 1,
  date,
  title: 't',
  amount,
  categoryId,
  payments: [],
});

describe('aggregation', () => {
  const list = [e(100, '2026-09-01', 'a'), e(50, '2026-11-02', 'b'), e(30.1, '2026-11-03', 'a'), e(0.2, '2026-11-03', 'b')];
  it('totals without floating point drift', () => {
    expect(totals(list)).toEqual({ total: 180.3, count: 4, paid: 180.3, due: 0 });
    expect(totals([e(0.1), e(0.2)]).total).toBe(0.3);
  });
  it('groups and sorts by total', () => {
    expect(groupBy(list, (x) => x.categoryId).map((x) => [x.key, x.total, x.count])).toEqual([
      ['a', 130.1, 2],
      ['b', 50.2, 2],
    ]);
  });
  it('lists months newest first and fills gaps up to the current month', () => {
    const m = monthlyTotals(list);
    expect(m[m.length - 1]).toEqual({ key: '2026-09', total: 100, count: 1 });
    expect(m.find((x) => x.key === '2026-10')).toEqual({ key: '2026-10', total: 0, count: 0 });
    expect(m[0].key).toBe(today().slice(0, 7));
  });
  it('sorts newest first, then most recently added', () => {
    const a = e(1, '2026-11-03');
    const b = e(1, '2026-11-03');
    const c = e(1, '2026-11-04');
    expect(sortNewest([a, b, c]).map((x) => x.id)).toEqual([c.id, b.id, a.id]);
  });
});

describe('date ranges', () => {
  it('resolves presets', () => {
    expect(resolveRange({ preset: 'this-month' }, '2026-02-14')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(resolveRange({ preset: 'last-month' }, '2026-01-10')).toEqual({ from: '2025-12-01', to: '2025-12-31' });
    expect(resolveRange({ preset: 'all' })).toEqual({});
  });
});

describe('payment state', () => {
  const withPaid = (amount: number, paid: number | undefined, payments: number[] = []) => ({
    ...e(amount),
    ...(paid === undefined ? {} : { paid }),
    payments: payments.map((p, i) => ({ id: String(i), date: '2026-11-01', amount: p, method: 'cash' as const })),
  });
  it('reads paid, partly paid and to be paid', () => {
    expect(statusOf(withPaid(100, 100))).toBe('paid');
    expect(statusOf(withPaid(100, 40))).toBe('partial');
    expect(dueOf(withPaid(100, 40))).toBe(60);
    expect(statusOf(withPaid(100, 0))).toBe('unpaid');
    expect(paidOf(withPaid(100, 150))).toBe(100); // never more than the expense
  });
  it('keeps older entries readable', () => {
    expect(statusOf(withPaid(100, undefined))).toBe('paid'); // no payment state recorded → paid
    expect(paidOf(withPaid(100, undefined, [30, 20]))).toBe(50); // first version's instalments
    expect(statusOf(withPaid(0.3, undefined, [0.1, 0.2]))).toBe('paid');
  });
  it('"to be paid" includes the balance left on partly paid bills', () => {
    const s = paymentSummary([withPaid(100, 100), withPaid(200, 50), withPaid(300, 0), withPaid(50, 10)]);
    expect(s.paid).toMatchObject({ count: 1, total: 100 });
    expect(s.partial).toMatchObject({ count: 2, total: 250, paid: 60, due: 190 });
    expect(s.toPay).toMatchObject({ count: 3, due: 490 }); // 150 + 300 + 40
    // Only a partly paid bill: its balance still shows as to be paid
    expect(paymentSummary([withPaid(12000, 5000)]).toPay).toMatchObject({ count: 1, due: 7000 });
    expect(hasBalance(withPaid(100, 100))).toBe(false);
    expect(totals([withPaid(100, 100), withPaid(200, 50), withPaid(300, 0)])).toMatchObject({ total: 600, paid: 150, due: 450 });
  });
});
