import { beforeEach, describe, expect, it } from 'vitest';
import { templateFor, TEMPLATES } from '../src/lib/templates';
import { useStore } from '../src/lib/store';
import { emptyData } from '../src/lib/defaults';

const names = (title: string) => templateFor(title).categories.map((c) => c.name);

describe('templateFor', () => {
  it('picks categories that fit the project name', () => {
    expect(templateFor('Home Renovation').id).toBe('renovation');
    expect(templateFor('Kitchen remodel').id).toBe('renovation');
    expect(templateFor('New House Construction').id).toBe('construction');
    expect(templateFor("Priya's Wedding").id).toBe('wedding');
    expect(templateFor('Appa 60th birthday party').id).toBe('event');
    expect(templateFor('Goa trip 2026').id).toBe('trip');
    expect(templateFor('Monthly household').id).toBe('household');
    expect(templateFor('New car').id).toBe('vehicle');
    expect(templateFor('Carpentry work').id).not.toBe('vehicle');
    expect(templateFor('Office interiors').id).toBe('interior');
    expect(templateFor('Amma hospital').id).toBe('medical');
    expect(templateFor('Kids school').id).toBe('education');
    expect(templateFor('Tea shop').id).toBe('business');
    expect(templateFor('Project X').id).toBe('general');
    expect(templateFor('').id).toBe('renovation');
  });
  it('every template ends with Other and has unique ids', () => {
    for (const t of [...TEMPLATES, templateFor('Project X')]) {
      expect(t.categories.at(-1)!.id).toBe('cat-misc');
      expect(new Set(t.categories.map((c) => c.id)).size).toBe(t.categories.length);
    }
    expect(names('Wedding')).toContain('Catering');
  });
});

describe('applying a template', () => {
  beforeEach(() => useStore.setState({ data: emptyData(), changeCounter: 0 }));

  it('replaces unused categories with the template, in template order, keeping used ones', () => {
    const s = useStore.getState();
    s.addExpense({ date: '2026-12-01', title: 'Paint', amount: 10, categoryId: 'cat-painting', payments: [] });
    s.applyTemplate(templateFor('Wedding'));
    const alive = useStore.getState().data.categories.filter((c) => !c.deleted);
    const ids = alive.map((c) => c.id);
    expect(ids).toContain('tpl-wedding-catering');
    expect(ids).toContain('cat-painting'); // still used by an expense
    expect(ids).not.toContain('cat-plumbing'); // unused default removed
    expect(ids).toContain('cat-misc');
  });

  it('is idempotent and adds only missing suggestions', () => {
    const s = useStore.getState();
    s.applyTemplate(templateFor('Goa trip'));
    const once = useStore.getState().data.categories.filter((c) => !c.deleted).length;
    s.applyTemplate(templateFor('Goa trip'));
    expect(useStore.getState().data.categories.filter((c) => !c.deleted).length).toBe(once);
    s.addCategories(templateFor('Wedding').categories);
    const all = useStore.getState().data.categories.filter((c) => !c.deleted);
    expect(all.filter((c) => c.name === 'Other')).toHaveLength(1);
    expect(all.some((c) => c.name === 'Jewellery')).toBe(true);
  });
});
