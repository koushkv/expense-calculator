import type { Expense } from './types';
import { round2 } from './expr';
import { monthKey, monthRange, today } from './dates';

export interface Totals {
  total: number;
  count: number;
}

export function totals(list: Expense[]): Totals {
  let total = 0;
  for (const e of list) total += e.amount;
  return { total: round2(total), count: list.length };
}

export interface Group {
  key: string;
  total: number;
  count: number;
}

export function groupBy(list: Expense[], keyOf: (e: Expense) => string): Group[] {
  const map = new Map<string, Group>();
  for (const e of list) {
    const k = keyOf(e);
    let g = map.get(k);
    if (!g) {
      g = { key: k, total: 0, count: 0 };
      map.set(k, g);
    }
    g.total += e.amount;
    g.count += 1;
  }
  return [...map.values()].map((g) => ({ ...g, total: round2(g.total) })).sort((a, b) => b.total - a.total);
}

/** Monthly totals, newest first, with empty months in between filled in. */
export function monthlyTotals(list: Expense[]): Group[] {
  if (list.length === 0) return [];
  const byMonth = new Map(groupBy(list, (e) => monthKey(e.date)).map((g) => [g.key, g]));
  let first = monthKey(list[0].date);
  let last = first;
  for (const e of list) {
    const m = monthKey(e.date);
    if (m < first) first = m;
    if (m > last) last = m;
  }
  const now = monthKey(today());
  if (now > last) last = now;
  return monthRange(first, last)
    .reverse()
    .map((m) => byMonth.get(m) ?? { key: m, total: 0, count: 0 });
}

/** Newest first; same day → most recently added first. */
export function sortNewest(list: Expense[]): Expense[] {
  return [...list].sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
}

export function filterByMonth(list: Expense[], month: string): Expense[] {
  return list.filter((e) => monthKey(e.date) === month);
}
