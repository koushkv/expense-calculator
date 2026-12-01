import type { AppData, Expense } from './types';
import { groupBy, totals } from './calc';
import { money, percent } from './format';

/** Plain-text summary for WhatsApp / messages. */
export function summaryText(list: Expense[], data: AppData): string {
  const c = data.settings.currency;
  const t = totals(list);
  const budget = data.settings.budget ?? 0;
  const catName = new Map(data.categories.map((x) => [x.id, x.name]));
  const lines = [`${data.settings.projectName} – expenses`, '', `Spent: ${money(t.total, c)}`];
  if (t.due > 0) lines.push(`Paid: ${money(t.paid, c)}`, `To be paid: ${money(t.due, c)}`);
  if (budget > 0) {
    lines.push(`Budget: ${money(budget, c)}`);
    lines.push(t.total > budget ? `Over budget by: ${money(t.total - budget, c)}` : `Remaining: ${money(budget - t.total, c)} (${percent(t.total / budget)} used)`);
  }
  const cats = groupBy(list, (e) => e.categoryId).slice(0, 8);
  if (cats.length) {
    lines.push('', 'Where the money went:');
    for (const g of cats) lines.push(`• ${catName.get(g.key) ?? 'Other'}: ${money(g.total, c)}`);
  }
  return lines.join('\n');
}
