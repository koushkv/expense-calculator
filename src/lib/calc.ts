import type { Expense, PaymentStatus } from './types';
import { round2 } from './expr';
import { inRange, monthKey, monthRange, today } from './dates';

export function paidOf(e: Expense): number {
  let s = 0;
  for (const p of e.payments) s += p.amount;
  return round2(s);
}

export function dueOf(e: Expense): number {
  return Math.max(0, round2(e.amount - paidOf(e)));
}

export function statusOf(e: Expense): PaymentStatus {
  const paid = paidOf(e);
  if (paid >= e.amount - 0.004) return 'paid';
  if (paid > 0) return 'partial';
  return 'unpaid';
}

export interface Totals {
  total: number;
  paid: number;
  due: number;
  count: number;
}

export function totals(list: Expense[]): Totals {
  let total = 0;
  let paid = 0;
  let due = 0;
  for (const e of list) {
    total += e.amount;
    paid += paidOf(e);
    due += dueOf(e);
  }
  return { total: round2(total), paid: round2(paid), due: round2(due), count: list.length };
}

export interface Group {
  key: string;
  total: number;
  paid: number;
  due: number;
  count: number;
}

export function groupBy(list: Expense[], keyOf: (e: Expense) => string): Group[] {
  const map = new Map<string, Group>();
  for (const e of list) {
    const k = keyOf(e);
    let g = map.get(k);
    if (!g) {
      g = { key: k, total: 0, paid: 0, due: 0, count: 0 };
      map.set(k, g);
    }
    g.total += e.amount;
    g.paid += paidOf(e);
    g.due += dueOf(e);
    g.count += 1;
  }
  return [...map.values()]
    .map((g) => ({ ...g, total: round2(g.total), paid: round2(g.paid), due: round2(g.due) }))
    .sort((a, b) => b.total - a.total);
}

/** Monthly totals with empty months filled in, oldest first. */
export function monthlySeries(list: Expense[], opts: { maxMonths?: number; endMonth?: string } = {}): Group[] {
  const end = opts.endMonth ?? monthKey(today());
  const byMonth = new Map(groupBy(list, (e) => monthKey(e.date)).map((g) => [g.key, g]));
  if (list.length === 0) return [];
  let first = end;
  for (const e of list) if (monthKey(e.date) < first) first = monthKey(e.date);
  let last = end;
  for (const e of list) if (monthKey(e.date) > last) last = monthKey(e.date);
  let months = monthRange(first, last);
  if (opts.maxMonths && months.length > opts.maxMonths) months = months.slice(-opts.maxMonths);
  return months.map((m) => byMonth.get(m) ?? { key: m, total: 0, paid: 0, due: 0, count: 0 });
}

export function filterByRange(list: Expense[], b: { from?: string; to?: string }): Expense[] {
  if (!b.from && !b.to) return list;
  return list.filter((e) => inRange(e.date, b));
}

/** Payments made (cash out) per method within a range, using payment dates. */
export function paymentsByMethod(list: Expense[], b: { from?: string; to?: string }) {
  const map = new Map<string, { key: string; total: number; count: number }>();
  for (const e of list) {
    for (const p of e.payments) {
      if (!inRange(p.date, b)) continue;
      let g = map.get(p.method);
      if (!g) {
        g = { key: p.method, total: 0, count: 0 };
        map.set(p.method, g);
      }
      g.total = round2(g.total + p.amount);
      g.count += 1;
    }
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

export function sortExpenses(list: Expense[], sort: SortKey): Expense[] {
  const arr = [...list];
  switch (sort) {
    case 'newest':
      return arr.sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
    case 'oldest':
      return arr.sort((a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date < b.date ? -1 : 1));
    case 'highest':
      return arr.sort((a, b) => b.amount - a.amount);
    case 'lowest':
      return arr.sort((a, b) => a.amount - b.amount);
  }
}

export type SortKey = 'newest' | 'oldest' | 'highest' | 'lowest';

export const SORT_LABELS: Record<SortKey, string> = {
  newest: 'Newest first',
  oldest: 'Oldest first',
  highest: 'Highest amount',
  lowest: 'Lowest amount',
};
