import { describe, expect, it } from 'vitest';
import { fingerprint, mergeData, normalizeData } from '../src/lib/merge';
import { emptyData } from '../src/lib/defaults';
import type { AppData, Expense } from '../src/lib/types';

const exp = (id: string, updatedAt: number, extra: Partial<Expense> = {}): Expense => ({
  id,
  createdAt: 1,
  updatedAt,
  date: '2026-11-01',
  title: id,
  amount: 100,
  categoryId: 'cat-misc',
  payments: [],
  ...extra,
});

const withExpenses = (list: Expense[]): AppData => ({ ...emptyData(), expenses: list });

describe('mergeData', () => {
  it('keeps the newest version of each record and unions the rest', () => {
    const a = withExpenses([exp('x', 5, { amount: 1 }), exp('only-a', 1)]);
    const b = withExpenses([exp('x', 9, { amount: 2 }), exp('only-b', 1)]);
    const m = mergeData(a, b);
    expect(m.expenses.find((e) => e.id === 'x')!.amount).toBe(2);
    expect(m.expenses.map((e) => e.id).sort()).toEqual(['only-a', 'only-b', 'x']);
  });

  it('deletions win when they are newer', () => {
    const a = withExpenses([exp('x', 5)]);
    const b = withExpenses([exp('x', 6, { deleted: true })]);
    expect(mergeData(a, b).expenses[0].deleted).toBe(true);
    expect(mergeData(b, a).expenses[0].deleted).toBe(true);
  });

  it('is commutative and idempotent (devices converge)', () => {
    const a = withExpenses([exp('x', 5, { amount: 1 }), exp('y', 3)]);
    const b = withExpenses([exp('x', 5, { amount: 7 }), exp('z', 2)]); // same timestamp tie
    const ab = mergeData(a, b);
    const ba = mergeData(b, a);
    expect(fingerprint(ab)).toBe(fingerprint(ba));
    expect(ab.expenses.find((e) => e.id === 'x')!.amount).toBe(ba.expenses.find((e) => e.id === 'x')!.amount);
    expect(fingerprint(mergeData(ab, ab))).toBe(fingerprint(ab));
  });

  it('settings follow the newest edit', () => {
    const a = emptyData();
    const b = { ...emptyData(), settings: { ...emptyData().settings, projectName: 'New', updatedAt: 10 } };
    expect(mergeData(a, b).settings.projectName).toBe('New');
    expect(mergeData(b, a).settings.projectName).toBe('New');
  });
});

describe('normalizeData', () => {
  it('repairs partial data and always includes default categories', () => {
    const d = normalizeData({ settings: { projectName: 'P', currency: 'INR', budget: '5000' }, expenses: [{ id: 'a', amount: '12.5', payments: [{ amount: '5' }] }] });
    expect(d.settings.budget).toBe(5000);
    expect(d.expenses[0].amount).toBe(12.5);
    expect(d.expenses[0].payments[0].amount).toBe(5);
    expect(d.categories.some((c) => c.id === 'cat-misc')).toBe(true);
  });
  it('throws on garbage', () => {
    expect(() => normalizeData('nope')).toThrow();
  });
});
