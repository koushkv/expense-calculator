import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X, Download, Plus, ReceiptText } from 'lucide-react';
import { useCategories, useCurrency, useDebounced, useExpenses, useLookups, useRooms, useVendors } from '../lib/hooks';
import { dueOf, filterByRange, sortExpenses, totals, SORT_LABELS, type SortKey } from '../lib/calc';
import { resolveRange, RANGE_LABELS } from '../lib/dates';
import { money, plural } from '../lib/format';
import { downloadFile, expensesToCsv, safeFileName } from '../lib/csv';
import { openNewExpense } from '../lib/ui';
import { useStore } from '../lib/store';
import { Card, EmptyState, PageHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Chip, Select, Segmented } from '../components/ui/Field';
import { ExpenseList } from '../components/ExpenseList';
import { RangePicker, rangeFromParams, rangeToParams } from '../components/RangePicker';

type StatusFilter = 'all' | 'paid' | 'due';

export function Expenses() {
  const [params, setParams] = useSearchParams();
  const all = useExpenses();
  const categories = useCategories();
  const rooms = useRooms();
  const vendors = useVendors();
  const look = useLookups();
  const currency = useCurrency();
  const settings = useStore((s) => s.data.settings);
  const [showFilters, setShowFilters] = useState(false);

  const q = params.get('q') ?? '';
  const [query, setQuery] = useState(q);
  const debounced = useDebounced(query, 180);
  const cat = params.get('cat') ?? '';
  const room = params.get('room') ?? '';
  const vendor = params.get('vendor') ?? '';
  const status = (params.get('status') as StatusFilter) || 'all';
  const sort = (params.get('sort') as SortKey) || 'newest';
  const range = rangeFromParams(params);

  const update = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    setParams(p, { replace: true });
  };

  const filtered = useMemo(() => {
    let list = filterByRange(all, resolveRange(range));
    if (cat) list = list.filter((e) => e.categoryId === cat);
    if (room) list = list.filter((e) => (room === 'none' ? !e.roomId : e.roomId === room));
    if (vendor) list = list.filter((e) => (vendor === 'none' ? !e.vendorId : e.vendorId === vendor));
    if (status === 'paid') list = list.filter((e) => dueOf(e) === 0);
    if (status === 'due') list = list.filter((e) => dueOf(e) > 0);
    const needle = debounced.trim().toLowerCase();
    if (needle) {
      list = list.filter((e) => {
        const hay = [
          e.title,
          e.notes,
          look.category.get(e.categoryId)?.name,
          e.vendorId ? look.vendor.get(e.vendorId)?.name : '',
          e.roomId ? look.room.get(e.roomId)?.name : '',
          String(e.amount),
        ]
          .join(' ')
          .toLowerCase();
        return needle.split(/\s+/).every((w) => hay.includes(w));
      });
    }
    return sortExpenses(list, sort);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, cat, room, vendor, status, sort, debounced, range.preset, range.from, range.to, look]);

  const t = totals(filtered);
  const active: { key: string; label: string; clear: () => void }[] = [];
  if (range.preset !== 'all')
    active.push({ key: 'range', label: RANGE_LABELS[range.preset], clear: () => { const p = new URLSearchParams(params); rangeToParams(p, { preset: 'all' }); setParams(p, { replace: true }); } });
  if (cat) active.push({ key: 'cat', label: look.category.get(cat)?.name ?? 'Category', clear: () => update({ cat: undefined }) });
  if (room) active.push({ key: 'room', label: room === 'none' ? 'No room' : (look.room.get(room)?.name ?? 'Room'), clear: () => update({ room: undefined }) });
  if (vendor) active.push({ key: 'vendor', label: vendor === 'none' ? 'No vendor' : (look.vendor.get(vendor)?.name ?? 'Vendor'), clear: () => update({ vendor: undefined }) });
  if (status !== 'all') active.push({ key: 'status', label: status === 'due' ? 'Balance due' : 'Fully paid', clear: () => update({ status: undefined }) });

  const exportCsv = () => downloadFile(`${safeFileName(settings.projectName)}-expenses.csv`, expensesToCsv(filtered, useStore.getState().data), 'text/csv;charset=utf-8');

  const filterControls = (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Select aria-label="Category" value={cat} onChange={(e) => update({ cat: e.target.value || undefined })}>
        <option value="">All categories</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
      <Select aria-label="Room or area" value={room} onChange={(e) => update({ room: e.target.value || undefined })}>
        <option value="">All rooms / areas</option>
        {rooms.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
        <option value="none">No room set</option>
      </Select>
      <Select aria-label="Vendor" value={vendor} onChange={(e) => update({ vendor: e.target.value || undefined })}>
        <option value="">All vendors</option>
        {vendors.map((v) => (
          <option key={v.id} value={v.id}>
            {v.name}
          </option>
        ))}
        <option value="none">No vendor set</option>
      </Select>
      <Select aria-label="Sort" value={sort} onChange={(e) => update({ sort: e.target.value === 'newest' ? undefined : e.target.value })}>
        {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
          <option key={k} value={k}>
            {SORT_LABELS[k]}
          </option>
        ))}
      </Select>
    </div>
  );

  return (
    <div>
      <PageHeader
        title="Expenses"
        actions={
          <>
            <Button size="sm" icon={<Download className="h-4 w-4" />} onClick={exportCsv} disabled={!filtered.length}>
              Excel (CSV)
            </Button>
            <span className="hidden lg:contents">
              <Button size="sm" variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => openNewExpense()}>
                Add expense
              </Button>
            </span>
          </>
        }
      />

      <div className="space-y-3">
        <div className="flex gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Search expenses</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-3" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                update({ q: e.target.value || undefined });
              }}
              placeholder="Search expenses"
              className="h-11 w-full rounded-xl border border-line bg-surface pl-11 pr-3 text-base text-ink outline-none placeholder:text-ink-3 focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
          </label>
          <Button
            className="lg:hidden"
            onClick={() => setShowFilters((s) => !s)}
            aria-expanded={showFilters}
            icon={<SlidersHorizontal className="h-5 w-5" />}
          >
            <span className="sr-only sm:not-sr-only">Filters</span>
            {active.filter((a) => a.key !== 'status').length > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-xs text-on-brand">{active.filter((a) => a.key !== 'status').length}</span>
            )}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Segmented<StatusFilter>
            size="sm"
            ariaLabel="Payment status"
            className="w-full sm:w-auto"
            value={status}
            onChange={(v) => update({ status: v === 'all' ? undefined : v })}
            options={[
              { value: 'all', label: 'All' },
              { value: 'due', label: 'Balance due' },
              { value: 'paid', label: 'Fully paid' },
            ]}
          />
          <RangePicker
            value={range}
            onChange={(r) => {
              const p = new URLSearchParams(params);
              rangeToParams(p, r);
              setParams(p, { replace: true });
            }}
          />
        </div>

        <div className={`${showFilters ? 'block' : 'hidden'} lg:block`}>{filterControls}</div>

        {active.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {active.map((a) => (
              <Chip key={a.key} active onClick={a.clear} icon={<X className="h-3.5 w-3.5" />} className="flex-row-reverse pr-2.5">
                {a.label}
              </Chip>
            ))}
            <button type="button" className="px-2 text-sm font-medium text-brand-ink hover:underline" onClick={() => { setQuery(''); setParams(new URLSearchParams(), { replace: true }); }}>
              Clear all
            </button>
          </div>
        )}
      </div>

      <Card className="mt-4 overflow-hidden">
        <div className="tnum flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-line bg-sunken/60 px-4 py-3 text-sm sm:px-5">
          <span className="font-medium text-ink">{plural(t.count, 'expense')}</span>
          <span className="text-ink-2">
            Total <b className="text-ink">{money(t.total, currency)}</b>
          </span>
          <span className="text-ink-2">
            Paid <b className="text-ink">{money(t.paid, currency)}</b>
          </span>
          <span className="text-ink-2">
            Due <b className={t.due > 0 ? 'text-bad' : 'text-ink'}>{money(t.due, currency)}</b>
          </span>
        </div>
        {filtered.length === 0 ? (
          all.length === 0 ? (
            <EmptyState
              icon={<ReceiptText className="h-6 w-6" />}
              title="No expenses yet"
              message="Tap the + button to add your first expense."
              action={
                <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => openNewExpense()}>
                  Add expense
                </Button>
              }
            />
          ) : (
            <EmptyState icon={<Search className="h-6 w-6" />} title="Nothing matches" message="Try a different search or clear the filters." />
          )
        ) : (
          <ExpenseList expenses={filtered} grouped={sort === 'newest' || sort === 'oldest'} />
        )}
      </Card>
    </div>
  );
}
