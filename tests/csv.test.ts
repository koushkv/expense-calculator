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
  it('maps columns, creates vendors/categories, and works out payments', () => {
    const csv = [
      'Date,Particulars,Amount (Rs),Category,Paid To,Amount Paid,Mode,Remarks',
      '01/11/2026,Cement,"7,600",Building materials,Sri Ram Hardware,7600,UPI,',
      '02/11/2026,Mason wages,12000,Labour,Ravi,5000,cash,balance later',
      '03/11/2026,Tiles,9000,Flooring & tiles,Tile Shop,,,',
      'bad date,Nothing,100,,,,,',
      '04/11/2026,No amount,,,,,,',
    ].join('\n');
    const r = importExpensesCsv(csv, emptyData(), 'dmy');
    expect(r.missingColumns).toEqual([]);
    expect(r.imported).toBe(3);
    expect(r.skipped.map((s) => s.line)).toEqual([5, 6]);
    const [cement, mason, tiles] = r.data.expenses;
    expect(cement.categoryId).toBe('cat-materials');
    expect(cement.payments[0]).toMatchObject({ amount: 7600, method: 'upi' });
    expect(mason.payments[0].amount).toBe(5000);
    expect(mason.notes).toBe('balance later');
    expect(tiles.payments[0].amount).toBe(9000); // no paid value → assumed fully paid
    expect(r.data.categories.map((c) => c.name)).toEqual(['Labour']);
    expect(r.data.vendors).toHaveLength(3);
  });
  it('reports missing required columns', () => {
    expect(importExpensesCsv('Item,Cost\nx,1', emptyData()).missingColumns).toEqual(['date']);
  });
  it('round-trips its own export', () => {
    const first = importExpensesCsv('Date,Item,Amount,Paid\n2026-11-01,Paint,1000,400', emptyData());
    const data = { ...emptyData(), expenses: first.data.expenses };
    const out = expensesToCsv(data.expenses, data);
    expect(detectColumns(parseCsv(out)[0])).toMatchObject({ date: 0, title: 1, amount: 5, paid: 6 });
    const again = importExpensesCsv(out, data);
    expect(again.data.expenses[0]).toMatchObject({ amount: 1000, title: 'Paint' });
    expect(again.data.expenses[0].payments[0].amount).toBe(400);
  });
  it('neutralises spreadsheet formulas on export', () => {
    const data = { ...emptyData(), expenses: importExpensesCsv('Date,Item,Amount\n2026-11-01,=HYPERLINK("x"),5', emptyData()).data.expenses };
    expect(expensesToCsv(data.expenses, data)).toContain(`"'=HYPERLINK(""x"")"`);
  });
});
