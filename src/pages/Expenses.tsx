import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, X, ReceiptText, Plus } from 'lucide-react';
import { useCategories, useCurrency, useDebounced, useExpenses, useLookups } from '../lib/hooks';
import { hasBalance, sortNewest, statusOf, totals } from '../lib/calc';
import { monthKey } from '../lib/dates';
import { money, monthLabel, plural } from '../lib/format';
import { openNewExpense } from '../lib/ui';
import { canEdit, useSync } from '../lib/sync';
import type { Expense } from '../lib/types';
import { Group, PageTitle, Empty } from '../components/ui/List';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Field';
import { ExpenseRow } from '../components/ExpenseRow';

const PAGE = 150;

/** "To be paid" shows every bill with a balance, including partly paid ones. */
const PAY_FILTERS = [
  { value: 'paid', label: 'Paid' },
  { value: 'partial', label: 'Partly paid' },
  { value: 'topay', label: 'To be paid' },
] as const;

export function Expenses() {
  const [params, setParams] = useSearchParams();
  const all = useExpenses();
  const categories = useCategories();
  const look = useLookups();
  const currency = useCurrency();
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [limit, setLimit] = useState(PAGE);
  const debounced = useDebounced(query, 150);
  const cat = params.get('cat') ?? '';
  const month = params.get('month') ?? '';
  const status = PAY_FILTERS.find((f) => f.value === params.get('status'))?.value;
  const editable = canEdit(useSync((s) => s.user));

  const setParam = (key: string, value?: string) => {
    const p = new URLSearchParams(params);
    if (value) p.set(key, value);
    else p.delete(key);
    setParams(p, { replace: true });
  };

  const filtered = useMemo(() => {
    let list = all;
    if (cat) list = list.filter((e) => e.categoryId === cat);
    if (month) list = list.filter((e) => monthKey(e.date) === month);
    if (status === 'paid') list = list.filter((e) => statusOf(e) === 'paid');
    if (status === 'partial') list = list.filter((e) => statusOf(e) === 'partial');
    if (status === 'topay') list = list.filter(hasBalance);
    const words = debounced.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length) {
      list = list.filter((e) => {
        const hay = [e.title, e.notes, e.addedBy, look.category.get(e.categoryId)?.name, e.vendorId ? look.vendor.get(e.vendorId)?.name : '', String(e.amount)].join(' ').toLowerCase();
        return words.every((w) => hay.includes(w));
      });
    }
    return sortNewest(list);
  }, [all, cat, month, status, debounced, look]);

  const groups = useMemo(() => {
    const monthTotals = new Map<string, number>();
    for (const e of filtered) monthTotals.set(monthKey(e.date), (monthTotals.get(monthKey(e.date)) ?? 0) + e.amount);
    const out: { month: string; items: Expense[]; total: number }[] = [];
    for (const e of filtered.slice(0, limit)) {
      const m = monthKey(e.date);
      const last = out[out.length - 1];
      if (last && last.month === m) last.items.push(e);
      else out.push({ month: m, items: [e], total: monthTotals.get(m) ?? 0 });
    }
    return out;
  }, [filtered, limit]);

  const t = totals(filtered);
  const filteredView = !!(cat || month || status || debounced.trim());

  return (
    <div>
      <PageTitle title="Expenses" />

      {all.length === 0 ? (
        <Group>
          <Empty
            icon={<ReceiptText className="h-7 w-7" />}
            title="No expenses yet"
            message="Expenses will be listed here, newest first."
            action={
              editable && (
                <Button variant="primary" size="lg" icon={<Plus className="h-5 w-5" />} onClick={() => openNewExpense()}>
                  Add Expense
                </Button>
              )
            }
          />
        </Group>
      ) : (
        <>
          <div className="space-y-3">
            <label className="relative block">
              <span className="sr-only">Search</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-3" />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setParam('q', e.target.value || undefined);
                }}
                placeholder="Search"
                className="h-12 w-full rounded-xl bg-fill pl-11 pr-4 text-[17px] text-ink outline-none placeholder:text-ink-3 focus:ring-2 focus:ring-brand/40"
              />
            </label>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Payment">
              {[{ value: undefined, label: 'All' }, ...PAY_FILTERS].map((f) => {
                const active = status === f.value;
                return (
                  <button
                    key={f.value ?? 'all'}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setParam('status', f.value)}
                    className={`h-10 rounded-full px-4 text-[15px] font-semibold transition-colors ${active ? 'bg-ink text-surface' : 'bg-surface text-ink hover:bg-hover'}`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-[12rem] flex-1 sm:flex-none">
                <Select aria-label="Category" value={cat} onChange={(e) => setParam('cat', e.target.value || undefined)} className={cat ? 'bg-brand-soft font-semibold text-brand-ink' : 'bg-surface'}>
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              {month && (
                <button
                  type="button"
                  onClick={() => setParam('month', undefined)}
                  className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand-soft px-4 text-[17px] font-semibold text-brand-ink"
                  aria-label={`Remove filter ${monthLabel(month)}`}
                >
                  {monthLabel(month)} <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-6 flex items-baseline justify-between gap-3 px-1">
            <span className="text-[17px] text-ink-2">{plural(t.count, 'expense')}</span>
            <span className="text-[17px] text-ink-2">
              Total <span className="tnum text-[22px] font-bold text-ink">{money(t.total, currency)}</span>
            </span>
          </div>
          {t.due > 0 && (
            <div className="tnum mt-1 flex justify-end gap-4 px-1 text-[15px] text-ink-2">
              <span>
                Paid <b className="text-ink">{money(t.paid, currency)}</b>
              </span>
              <span>
                Balance to pay <b className="text-bad">{money(t.due, currency)}</b>
              </span>
            </div>
          )}

          {filtered.length === 0 ? (
            <Group className="mt-3">
              <Empty
                icon={<Search className="h-7 w-7" />}
                title="Nothing found"
                message="Try another word, or show all expenses."
                action={
                  filteredView && (
                    <Button
                      onClick={() => {
                        setQuery('');
                        setParams(new URLSearchParams(), { replace: true });
                      }}
                    >
                      Show All
                    </Button>
                  )
                }
              />
            </Group>
          ) : (
            <div className="mt-3 space-y-6">
              {groups.map((g) => (
                <section key={g.month}>
                  <div className="mb-2 flex items-baseline justify-between px-1">
                    <h2 className="text-[20px] font-bold tracking-tight text-ink">{monthLabel(g.month)}</h2>
                    <span className="tnum text-[17px] font-semibold text-ink-2">{money(g.total, currency)}</span>
                  </div>
                  <div className="overflow-hidden rounded-[20px] bg-surface">
                    {g.items.map((e) => (
                      <ExpenseRow key={e.id} e={e} showCategory={!cat} />
                    ))}
                  </div>
                </section>
              ))}
              {filtered.length > limit && (
                <div className="text-center">
                  <Button onClick={() => setLimit((l) => l + PAGE * 2)}>Show More</Button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
