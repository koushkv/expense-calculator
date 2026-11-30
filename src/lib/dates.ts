/** Dates are stored as local calendar days in YYYY-MM-DD form, which sorts correctly as text. */

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function today(): string {
  return toISODate(new Date());
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function isValidISODate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = parseISODate(s);
  return toISODate(d) === s;
}

export function addDays(s: string, days: number): string {
  const d = parseISODate(s);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function monthKey(s: string): string {
  return s.slice(0, 7);
}

export function startOfMonth(s: string): string {
  return `${s.slice(0, 7)}-01`;
}

export function endOfMonth(s: string): string {
  const d = parseISODate(startOfMonth(s));
  d.setMonth(d.getMonth() + 1);
  d.setDate(0);
  return toISODate(d);
}

export function addMonths(monthStart: string, n: number): string {
  const d = parseISODate(monthStart);
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  return toISODate(d);
}

/** List of YYYY-MM keys from `from` to `to` (inclusive). */
export function monthRange(fromMonth: string, toMonth: string): string[] {
  const out: string[] = [];
  let cur = `${fromMonth}-01`;
  let guard = 0;
  while (cur.slice(0, 7) <= toMonth && guard++ < 600) {
    out.push(cur.slice(0, 7));
    cur = addMonths(cur, 1);
  }
  return out;
}

export function daysBetween(a: string, b: string): number {
  const ms = parseISODate(b).getTime() - parseISODate(a).getTime();
  return Math.round(ms / 86400000);
}

export type RangePreset =
  | 'all'
  | 'this-month'
  | 'last-month'
  | 'last-30'
  | 'last-90'
  | 'this-year'
  | 'custom';

export interface DateRange {
  preset: RangePreset;
  from?: string;
  to?: string;
}

export const RANGE_LABELS: Record<RangePreset, string> = {
  all: 'All time',
  'this-month': 'This month',
  'last-month': 'Last month',
  'last-30': 'Last 30 days',
  'last-90': 'Last 3 months',
  'this-year': 'This year',
  custom: 'Custom dates',
};

/** Resolve a preset to concrete inclusive bounds. Undefined bound = open-ended. */
export function resolveRange(r: DateRange, now = today()): { from?: string; to?: string } {
  switch (r.preset) {
    case 'all':
      return {};
    case 'this-month':
      return { from: startOfMonth(now), to: endOfMonth(now) };
    case 'last-month': {
      const start = addMonths(startOfMonth(now), -1);
      return { from: start, to: endOfMonth(start) };
    }
    case 'last-30':
      return { from: addDays(now, -29), to: now };
    case 'last-90':
      return { from: addDays(now, -89), to: now };
    case 'this-year':
      return { from: `${now.slice(0, 4)}-01-01`, to: `${now.slice(0, 4)}-12-31` };
    case 'custom':
      return { from: r.from || undefined, to: r.to || undefined };
  }
}

export function inRange(date: string, b: { from?: string; to?: string }): boolean {
  if (b.from && date < b.from) return false;
  if (b.to && date > b.to) return false;
  return true;
}
