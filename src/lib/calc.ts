import type { Expense, PaymentStatus } from './types';
import { round2 } from './expr';
import { monthKey, monthRange, today } from './dates';

/** Amount paid so far (never more than the expense itself). */
export function paidOf(e: Expense): number {
  let paid: number;
  if (typeof e.paid === 'number') paid = e.paid;
  else if (e.payments?.length) paid = e.payments.reduce((s, p) => s + p.amount, 0);
  else paid = e.amount; // older entries without a payment state count as paid
  return round2(Math.min(Math.max(0, paid), e.amount));
}

export function dueOf(e: Expense): number {
  return round2(e.amount - paidOf(e));
}

export function statusOf(e: Expense): PaymentStatus {
  const paid = paidOf(e);
  if (paid >= e.amount - 0.004) return 'paid';
  return paid > 0 ? 'partial' : 'unpaid';
}

export const STATUS_LABEL: Record<PaymentStatus, string> = { paid: 'Paid', partial: 'Partly paid', unpaid: 'To be paid' };

export interface Totals {
  total: number;
  count: number;
  paid: number;
  due: number;
}

export function totals(list: Expense[]): Totals {
  let total = 0;
  let paid = 0;
  for (const e of list) {
    total += e.amount;
    paid += paidOf(e);
  }
  return { total: round2(total), count: list.length, paid: round2(paid), due: round2(total - paid) };
}

/** True when something is still to be paid on this expense (nothing paid yet, or partly paid). */
export const hasBalance = (e: Expense) => dueOf(e) > 0;

/**
 * Payment overview: fully paid bills, partly paid bills, and everything still to be paid
 * (`toPay` includes the balance left on partly paid bills, so it is the full amount still owed).
 */
export function paymentSummary(list: Expense[]) {
  return {
    paid: totals(list.filter((e) => statusOf(e) === 'paid')),
    partial: totals(list.filter((e) => statusOf(e) === 'partial')),
    toPay: totals(list.filter(hasBalance)),
  };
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
