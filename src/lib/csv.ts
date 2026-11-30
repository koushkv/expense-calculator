import type { AppData, Category, Expense, PaymentMethod, Room, Vendor } from './types';
import { dueOf, paidOf, statusOf } from './calc';
import { isValidISODate, toISODate, today } from './dates';
import { evaluate, round2 } from './expr';
import { uid } from './id';
import { MISC_CATEGORY_ID } from './defaults';

export const METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash',
  upi: 'UPI',
  bank: 'Bank transfer',
  card: 'Card',
  cheque: 'Cheque',
  other: 'Other',
};

export const STATUS_LABELS = { paid: 'Paid', partial: 'Part paid', unpaid: 'Not paid' } as const;

// ---- Writing -----------------------------------------------------------------------------

function cell(v: unknown): string {
  if (v === undefined || v === null) return '';
  if (typeof v === 'number') return String(v);
  let s = String(v);
  // Stop spreadsheet apps from treating text as a formula.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: unknown[][]): string {
  // BOM so Excel opens UTF-8 (₹, accents) correctly.
  return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
}

export function expensesToCsv(list: Expense[], data: AppData): string {
  const cat = new Map(data.categories.map((c) => [c.id, c.name]));
  const room = new Map(data.rooms.map((r) => [r.id, r.name]));
  const vendor = new Map(data.vendors.map((v) => [v.id, v.name]));
  const header = ['Date', 'Item', 'Category', 'Room / Area', 'Vendor / Paid to', 'Amount', 'Paid', 'Due', 'Status', 'Payment method', 'Quantity', 'Unit', 'Rate', 'Notes'];
  const rows = list.map((e) => [
    e.date,
    e.title,
    cat.get(e.categoryId) ?? '',
    e.roomId ? (room.get(e.roomId) ?? '') : '',
    e.vendorId ? (vendor.get(e.vendorId) ?? '') : '',
    e.amount,
    paidOf(e),
    dueOf(e),
    STATUS_LABELS[statusOf(e)],
    [...new Set(e.payments.map((p) => METHOD_LABELS[p.method] ?? p.method))].join(' + '),
    e.quantity ?? '',
    e.unit ?? '',
    e.rate ?? '',
    e.notes ?? '',
  ]);
  return toCsv([header, ...rows]);
}

export function downloadFile(name: string, content: BlobPart, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function safeFileName(s: string): string {
  return s.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'expenses';
}

// ---- Reading -----------------------------------------------------------------------------

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  // Excel in some regions saves with semicolons.
  const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
  const delim = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : firstLine.includes('\t') && !firstLine.includes(',') ? '\t' : ',';
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === delim) {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ''));
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

export type DateOrder = 'dmy' | 'mdy';

export function defaultDateOrder(): DateOrder {
  const lang = typeof navigator !== 'undefined' ? navigator.language : 'en-IN';
  return /^en-US|^en-PH|^es-US/i.test(lang) ? 'mdy' : 'dmy';
}

export function parseDate(raw: string, order: DateOrder = 'dmy'): string | null {
  const s = raw.trim().replace(/^'/, '');
  if (!s) return null;
  const iso = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (iso) return fix(+iso[1], +iso[2], +iso[3]);
  const num = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (num) {
    let [a, b, y] = [+num[1], +num[2], +num[3]];
    if (y < 100) y += 2000;
    if (a > 12) return fix(y, b, a);
    if (b > 12) return fix(y, a, b);
    return order === 'mdy' ? fix(y, a, b) : fix(y, b, a);
  }
  const named = s.match(/^(\d{1,2})[\s\-/.]*([A-Za-z]{3,})[\s\-/.,]*(\d{2,4})$/);
  if (named) {
    const m = MONTHS.indexOf(named[2].slice(0, 3).toLowerCase());
    let y = +named[3];
    if (y < 100) y += 2000;
    if (m >= 0) return fix(y, m + 1, +named[1]);
  }
  const named2 = s.match(/^([A-Za-z]{3,})[\s\-/.]*(\d{1,2})(?:st|nd|rd|th)?[\s,]*(\d{2,4})$/);
  if (named2) {
    const m = MONTHS.indexOf(named2[1].slice(0, 3).toLowerCase());
    let y = +named2[3];
    if (y < 100) y += 2000;
    if (m >= 0) return fix(y, m + 1, +named2[2]);
  }
  // Excel serial date number
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 86400000);
    return fix(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  return null;

  function fix(y: number, m: number, d: number): string | null {
    const out = toISODate(new Date(y, m - 1, d));
    return isValidISODate(out) && out.startsWith(String(y).padStart(4, '0')) && +out.slice(5, 7) === m ? out : null;
  }
}

export function parseAmount(raw: string): number | null {
  const s = raw.trim().replace(/^'/, '');
  if (!s) return null;
  const neg = /^\(.*\)$/.test(s);
  const cleaned = s
    .replace(/\/-\s*$/, '') // "450/-"
    .replace(/^[^\d(+\-.]+/, '') // leading currency text such as "Rs." or "₹"
    .replace(/^\.(?=\D)/, '')
    .replace(/[^\d)]+$/, '') // trailing text such as " INR"
    .replace(/[^\d.,\-+*/×÷x()]/gi, '')
    .replace(/,/g, '');
  if (!cleaned) return null;
  const v = evaluate(cleaned);
  if (v === null) return null;
  return neg ? -Math.abs(v) : v;
}

const FIELD_ALIASES: Record<string, string[]> = {
  date: ['date', 'day', 'bill date', 'invoice date', 'expense date', 'paid on'],
  title: ['item', 'title', 'description', 'details', 'particulars', 'expense', 'what', 'name', 'narration', 'purpose'],
  amount: ['amount', 'cost', 'total', 'price', 'value', 'total amount', 'bill amount', 'expense amount'],
  category: ['category', 'type', 'head', 'expense type', 'work'],
  room: ['room', 'area', 'room / area', 'room/area', 'location', 'space'],
  vendor: ['vendor', 'payee', 'paid to', 'vendor / paid to', 'shop', 'supplier', 'contractor', 'person'],
  paid: ['paid', 'amount paid', 'paid amount', 'payment'],
  status: ['status', 'payment status'],
  method: ['method', 'payment method', 'mode', 'payment mode', 'paid by', 'paid via'],
  quantity: ['quantity', 'qty'],
  unit: ['unit', 'uom'],
  rate: ['rate', 'unit price', 'price per unit'],
  notes: ['notes', 'note', 'remarks', 'comment', 'comments'],
};

export function detectColumns(header: string[]): Record<string, number> {
  const norm = header.map((h) => h.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[^a-z /]/g, '').trim());
  const out: Record<string, number> = {};
  for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
    const idx = norm.findIndex((h, i) => aliases.includes(h) && !Object.values(out).includes(i));
    if (idx >= 0) out[field] = idx;
  }
  // Second pass: partial matches ("Amount (Rs)", "Paid To").
  for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
    if (field in out) continue;
    const idx = norm.findIndex((h, i) => !Object.values(out).includes(i) && aliases.some((a) => h.startsWith(a)));
    if (idx >= 0) out[field] = idx;
  }
  return out;
}

function parseMethod(raw: string): PaymentMethod {
  const s = raw.toLowerCase();
  if (/upi|gpay|google pay|phonepe|paytm|bhim/.test(s)) return 'upi';
  if (/bank|neft|rtgs|imps|transfer|online|net ?banking|wire|ach/.test(s)) return 'bank';
  if (/card|credit|debit|visa|master/.test(s)) return 'card';
  if (/cheque|check|chq|dd/.test(s)) return 'cheque';
  if (/cash/.test(s)) return 'cash';
  return s ? 'other' : 'cash';
}

export interface CsvImportResult {
  data: Pick<AppData, 'expenses' | 'categories' | 'rooms' | 'vendors'>;
  imported: number;
  skipped: { line: number; reason: string }[];
  missingColumns: string[];
}

const COLORS: Category['color'][] = ['blue', 'orange', 'teal', 'amber', 'pink', 'green', 'violet', 'red', 'cyan', 'lime', 'indigo'];

export function importExpensesCsv(text: string, current: AppData, order: DateOrder = defaultDateOrder()): CsvImportResult {
  const rows = parseCsv(text);
  const result: CsvImportResult = {
    data: { expenses: [], categories: [], rooms: [], vendors: [] },
    imported: 0,
    skipped: [],
    missingColumns: [],
  };
  if (rows.length < 2) {
    result.missingColumns = ['date', 'amount'];
    return result;
  }
  const cols = detectColumns(rows[0]);
  result.missingColumns = ['date', 'amount'].filter((k) => !(k in cols));
  if (result.missingColumns.length) return result;

  const t = Date.now();
  const byName = <T extends { name: string; deleted?: boolean }>(list: T[]) =>
    new Map(list.filter((x) => !x.deleted).map((x) => [x.name.trim().toLowerCase(), x]));
  const cats = byName<Category>(current.categories);
  const rooms = byName<Room>(current.rooms);
  const vendors = byName<Vendor>(current.vendors);
  const get = (r: string[], k: string) => (k in cols ? (r[cols[k]] ?? '').trim() : '');

  const findOrCreate = <T extends { id: string; name: string }>(
    map: Map<string, T>,
    name: string,
    make: (name: string) => T,
    sink: T[],
  ): string | undefined => {
    const n = name.trim();
    if (!n) return undefined;
    const key = n.toLowerCase();
    let found = map.get(key);
    if (!found) {
      found = make(n);
      map.set(key, found);
      sink.push(found);
    }
    return found.id;
  };

  rows.slice(1).forEach((r, i) => {
    const line = i + 2;
    const date = parseDate(get(r, 'date'), order);
    const amount = parseAmount(get(r, 'amount'));
    if (!date) return result.skipped.push({ line, reason: 'date not recognised' });
    if (amount === null || amount <= 0) return result.skipped.push({ line, reason: 'amount missing or not a number' });

    const categoryName = get(r, 'category');
    const categoryId = categoryName
      ? findOrCreate(
          cats,
          categoryName,
          (name) => ({ id: uid(), name, icon: 'shapes', color: COLORS[(cats.size + result.data.categories.length) % COLORS.length], createdAt: t, updatedAt: t }),
          result.data.categories,
        )!
      : MISC_CATEGORY_ID;
    const roomId = findOrCreate(rooms, get(r, 'room'), (name) => ({ id: uid(), name, createdAt: t, updatedAt: t }), result.data.rooms);
    const vendorId = findOrCreate(vendors, get(r, 'vendor'), (name) => ({ id: uid(), name, createdAt: t, updatedAt: t }), result.data.vendors);

    // Work out how much was paid.
    const paidRaw = get(r, 'paid');
    const statusRaw = get(r, 'status').toLowerCase();
    let paid = amount;
    const paidNum = paidRaw ? parseAmount(paidRaw) : null;
    if (paidNum !== null) paid = Math.min(Math.max(0, paidNum), amount);
    else if (/^(no|n|false|0|pending|unpaid|not paid|due)$/i.test(paidRaw)) paid = 0;
    if (/pending|unpaid|not paid|due/.test(statusRaw) && paidNum === null) paid = 0;

    const qty = parseAmount(get(r, 'quantity'));
    const rate = parseAmount(get(r, 'rate'));
    const e: Expense = {
      id: uid(),
      createdAt: t + i,
      updatedAt: t,
      date,
      title: get(r, 'title') || categoryName || 'Expense',
      amount: round2(amount),
      categoryId,
      payments: paid > 0 ? [{ id: uid(), date, amount: round2(paid), method: parseMethod(get(r, 'method')) }] : [],
    };
    if (roomId) e.roomId = roomId;
    if (vendorId) e.vendorId = vendorId;
    if (qty && qty > 0) e.quantity = qty;
    if (get(r, 'unit')) e.unit = get(r, 'unit');
    if (rate && rate > 0) e.rate = rate;
    if (get(r, 'notes')) e.notes = get(r, 'notes');
    result.data.expenses.push(e);
    result.imported++;
  });
  return result;
}

export function csvTemplate(): string {
  const d = today();
  return toCsv([
    ['Date', 'Item', 'Amount', 'Category', 'Room / Area', 'Vendor / Paid to', 'Paid', 'Payment method', 'Notes'],
    [d, 'Cement 20 bags', 7600, 'Building materials', 'Whole house', 'Sri Ram Hardware', 7600, 'UPI', ''],
    [d, 'Mason - week 1 wages', 12000, 'Labour & contractor', 'Kitchen', 'Ravi (Mason)', 5000, 'Cash', 'Balance next week'],
  ]);
}
