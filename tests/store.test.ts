import { beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../src/lib/store';
import { emptyData } from '../src/lib/defaults';
import { mergeData } from '../src/lib/merge';

const s = () => useStore.getState();
const alive = () => s().data.expenses.filter((e) => !e.deleted);

beforeEach(() => {
  useStore.setState({ data: emptyData(), changeCounter: 0 });
});

const add = (amount: number, date = '2026-11-01') => s().addExpense({ date, title: 'x', amount, categoryId: 'cat-misc', payments: [] });

describe('store', () => {
  it('adds, edits, deletes and restores', () => {
    const e = add(100);
    expect(s().changeCounter).toBe(1);
    s().updateExpense(e.id, { amount: 150 });
    expect(alive()[0].amount).toBe(150);
    s().deleteExpense(e.id);
    expect(alive()).toHaveLength(0);
    s().restoreExpense(e.id);
    expect(alive()).toHaveLength(1);
  });

  it('adds a typed-in category once, with a fitting icon', () => {
    const a = s().addCategory('  Waterproofing ');
    const b = s().addCategory('waterproofing');
    expect(a.id).toBe(b.id);
    expect(a.name).toBe('Waterproofing');
    expect(a.icon).toBe('building');
    expect(s().addCategory('Granite counter').icon).toBe('grid');
    expect(s().addCategory('Plumbing').id).toBe('cat-plumbing'); // existing default reused
  });

  it('ensureVendor reuses names case-insensitively', () => {
    const a = s().ensureVendor('Sri Ram Hardware');
    const b = s().ensureVendor('  sri ram hardware ');
    expect(a).toBe(b);
    expect(s().data.vendors).toHaveLength(1);
  });

  it('deleting a category moves its expenses', () => {
    const c = s().saveCategory({ name: 'Temp' });
    const e = s().addExpense({ date: '2026-11-01', title: 'x', amount: 5, categoryId: c.id, payments: [] });
    s().deleteCategory(c.id, 'cat-labour');
    expect(s().data.expenses.find((x) => x.id === e.id)!.categoryId).toBe('cat-labour');
  });

  it('replace-import wins over the old data even after merging with an older synced copy', () => {
    add(100);
    add(200);
    const oldCloudCopy = s().data;
    const backup = { ...emptyData(), expenses: [{ id: 'b1', createdAt: 1, updatedAt: 1, date: '2026-01-01', title: 'from backup', amount: 7, categoryId: 'cat-misc', payments: [] }] };
    s().importData(backup, 'replace');
    const live = mergeData(s().data, oldCloudCopy).expenses.filter((e) => !e.deleted);
    expect(live.map((e) => e.title)).toEqual(['from backup']);
  });

  it('eraseAll removes everything (and syncs as deletions)', () => {
    add(100);
    s().saveVendor({ name: 'V' });
    s().addCategory('Custom');
    s().updateSettings({ budget: 5000, projectName: 'P' });
    s().eraseAll();
    expect(alive()).toHaveLength(0);
    expect(s().data.vendors.every((v) => v.deleted)).toBe(true);
    expect(s().data.categories.find((c) => c.name === 'Custom')?.deleted).toBe(true);
    expect(s().data.settings.budget).toBeUndefined();
  });
});
