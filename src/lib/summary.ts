import type { AppData, Expense } from './types';
import { groupBy, totals } from './calc';
import { dateLong, money, percent } from './format';
import { resolveRange, RANGE_LABELS, type DateRange } from './dates';

export function rangeText(range: DateRange): string {
  const b = resolveRange(range);
  if (!b.from && !b.to) return RANGE_LABELS.all;
  if (b.from && b.to) return `${dateLong(b.from)} – ${dateLong(b.to)}`;
  return b.from ? `From ${dateLong(b.from)}` : `Until ${dateLong(b.to!)}`;
}

/** Plain-text summary for WhatsApp / messages. */
export function summaryText(list: Expense[], data: AppData, range: DateRange): string {
  const c = data.settings.currency;
  const t = totals(list);
  const cats = groupBy(list, (e) => e.categoryId).slice(0, 6);
  const catName = new Map(data.categories.map((x) => [x.id, x.name]));
  const lines = [
    `${data.settings.projectName} – expense summary`,
    rangeText(range),
    '',
    `Total spent: ${money(t.total, c)} (${t.count} expenses)`,
    `Paid: ${money(t.paid, c)}`,
    `Balance due: ${money(t.due, c)}`,
  ];
  if (data.settings.budget && range.preset === 'all') {
    lines.push(`Budget: ${money(data.settings.budget, c)} (${percent(t.total / data.settings.budget)} used)`);
  }
  if (cats.length) {
    lines.push('', 'Top categories:');
    for (const g of cats) lines.push(`• ${catName.get(g.key) ?? 'Other'}: ${money(g.total, c)}`);
  }
  return lines.join('\n');
}
