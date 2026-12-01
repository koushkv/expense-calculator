import { describe, expect, it } from 'vitest';
import { detectColumns, expensesToCsv, importExpensesCsv, parseAmount, parseCsv, parseDate } from '../src/lib/csv';
import { emptyData } from '../src/lib/defaults';

describe('parseCsv', () => {
  it('handles quotes, commas, newlines and semicolons', () => {
    expect(parseCsv('a,b\n"x, y","he said ""hi"""\r\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'he said "hi"'],
    ]);
    expect(parseCsv('Date;Amount\n01/02/2026;1.200')).toEqual([
      ['Date', 'Amount'],
      ['01/02/2026', '1.200'],
    ]);
  });
});

describe('parseDate', () => {
  it('understands common formats', () => {
    expect(parseDate('2026-11-30')).toBe('2026-11-30');
    expect(parseDate('30/11/2026')).toBe('2026-11-30');
    expect(parseDate('05/11/2026', 'dmy')).toBe('2026-11-05');
    expect(parseDate('05/11/2026', 'mdy')).toBe('2026-05-11');
    expect(parseDate('30-Nov-26')).toBe('2026-11-30');
    expect(parseDate('Nov 30, 2026')).toBe('2026-11-30');
    expect(parseDate('46000')).toBe('2025-12-09');
    expect(parseDate('31/02/2026')).toBeNull();
    expect(parseDate('hello')).toBeNull();
  });
});

describe('parseAmount', () => {
  it('strips currency and separators', () => {
    expect(parseAmount('₹1,25,000.50')).toBe(125000.5);
    expect(parseAmount('Rs. 450')).toBe(450);
    expect(parseAmount('$ 12')).toBe(12);
    expect(parseAmount('450/-')).toBe(450);
    expect(parseAmount('1200 INR')).toBe(1200);
    expect(parseAmount('(300)')).toBe(-300);
    expect(parseAmount('')).toBeNull();
  });
});

describe('importExpensesCsv', () => {
  it('maps columns and creates missing categories and people', () => {
    const csv = [
      'Date,Particulars,Amount (Rs),Category,Paid To,Remarks',
      '01/11/2026,Cement,"7,600",Materials,Sri Ram Hardware,',
      '02/11/2026,Mason wages,12000,Labour,Ravi,balance later',
      '03/11/2026,Granite,9000,Granite work,,',
      'bad date,Nothing,100,,,',
      '04/11/2026,No amount,,,,',
    ].join('\n');
    const r = importExpensesCsv(csv, emptyData(), 'dmy');
    expect(r.missingColumns).toEqual([]);
    expect(r.imported).toBe(3);
    expect(r.skipped.map((s) => s.line)).toEqual([5, 6]);
    const [cement, mason, granite] = r.data.expenses;
    expect(cement).toMatchObject({ categoryId: 'cat-materials', amount: 7600, paid: 7600, date: '2026-11-01' });
    expect(mason.notes).toBe('balance later');
    expect(r.data.categories.map((c) => [c.name, c.icon])).toEqual([['Granite work', 'grid']]);
    expect(granite.categoryId).toBe(r.data.categories[0].id);
    expect(r.data.vendors.map((v) => v.name)).toEqual(['Sri Ram Hardware', 'Ravi']);
  });
  it('reads how much was paid from Paid / Status columns', () => {
    const csv = [
      'Date,Item,Amount,Paid,Status',
      '2026-11-01,Cement,1000,1000,',
      '2026-11-02,Mason,5000,2000,',
      '2026-11-03,Tiles,8000,,Pending',
      '2026-11-04,Paint,3000,no,',
      '2026-11-05,Sand,900,yes,',
      '2026-11-06,Wood,700,,',
    ].join('\n');
    expect(importExpensesCsv(csv, emptyData()).data.expenses.map((e) => e.paid)).toEqual([1000, 2000, 0, 0, 900, 700]);
  });
  it('accepts "Amount paid" as the amount column', () => {
    const r = importExpensesCsv('Date,Description,Amount Paid\n2026-11-01,Sand,4500', emptyData());
    expect(r.data.expenses[0]).toMatchObject({ title: 'Sand', amount: 4500, paid: 4500 });
  });
  it('reports missing required columns', () => {
    expect(importExpensesCsv('Item,Notes\nx,1', emptyData()).missingColumns).toEqual(['date', 'amount']);
  });
  it('round-trips its own export (and skips the total row)', () => {
    const first = importExpensesCsv('Date,Item,Amount,Paid,Paid to\n2026-11-01,Paint,1000,400,Lakshmi', emptyData());
    const data = { ...emptyData(), expenses: first.data.expenses, vendors: first.data.vendors };
    const out = expensesToCsv(data.expenses, data);
    expect(out).toContain('Partly paid');
    expect(detectColumns(parseCsv(out)[0])).toMatchObject({ date: 0, title: 1, category: 2, vendor: 3, amount: 4, paid: 5, status: 7, notes: 8 });
    const again = importExpensesCsv(out, data);
    expect(again.imported).toBe(1);
    expect(again.skipped).toEqual([]);
    expect(again.data.expenses[0]).toMatchObject({ amount: 1000, paid: 400, title: 'Paint', vendorId: data.vendors[0].id });
  });
  it('neutralises spreadsheet formulas on export', () => {
    const data = { ...emptyData(), expenses: importExpensesCsv('Date,Item,Amount\n2026-11-01,=HYPERLINK("x"),5', emptyData()).data.expenses };
    expect(expensesToCsv(data.expenses, data)).toContain(`"'=HYPERLINK(""x"")"`);
  });
});
