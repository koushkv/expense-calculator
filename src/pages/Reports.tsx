import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, Printer, Share2, ChartColumn, MapPin, Store, Tag, Wallet } from 'lucide-react';
import { useCurrency, useExpenses, useLookups } from '../lib/hooks';
import { useStore } from '../lib/store';
import { filterByRange, groupBy, monthlySeries, paymentsByMethod, totals } from '../lib/calc';
import { endOfMonth, resolveRange, type DateRange } from '../lib/dates';
import { money, moneyCompact, monthLabel, plural } from '../lib/format';
import { downloadFile, expensesToCsv, METHOD_LABELS, safeFileName } from '../lib/csv';
import { summaryText } from '../lib/summary';
import type { PaymentMethod } from '../lib/types';
import { Card, CardHeader, EmptyState, PageHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { CategoryIcon } from '../components/ui/Bits';
import { BarList } from '../components/charts/BarList';
import { ColumnChart } from '../components/charts/ColumnChart';
import { Chip } from '../components/ui/Field';
import { RangePicker, rangeFromParams, rangeToParams } from '../components/RangePicker';
import { toast } from '../components/ui/Toast';

type View = 'category' | 'room' | 'vendor' | 'month' | 'method';

function rangeQuery(r: DateRange) {
  const p = new URLSearchParams();
  rangeToParams(p, r);
  const s = p.toString();
  return s ? `&${s}` : '';
}

export function Reports() {
  const [params, setParams] = useSearchParams();
  const all = useExpenses();
  const look = useLookups();
  const currency = useCurrency();
  const view = (params.get('view') as View) || 'category';
  const range = rangeFromParams(params);
  const bounds = resolveRange(range);
  const list = useMemo(() => filterByRange(all, bounds), [all, bounds.from, bounds.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = totals(list);
  const rq = rangeQuery(range);

  const setView = (v: View) => {
    const p = new URLSearchParams(params);
    if (v === 'category') p.delete('view');
    else p.set('view', v);
    setParams(p, { replace: true });
  };

  const data = useStore.getState().data;
  const exportCsv = () => downloadFile(`${safeFileName(data.settings.projectName)}-expenses.csv`, expensesToCsv(list, data), 'text/csv;charset=utf-8');
  const share = async () => {
    const text = summaryText(list, useStore.getState().data, range);
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Expense summary', text });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast('Summary copied. Paste it in WhatsApp or a message.', { tone: 'info' });
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    }
  };
  const printParams = new URLSearchParams();
  rangeToParams(printParams, range);

  const breakdown = useMemo(() => {
    if (view === 'month' || view === 'method') return [];
    const key = view === 'category' ? (e: (typeof list)[number]) => e.categoryId : view === 'room' ? (e: (typeof list)[number]) => e.roomId ?? '' : (e: (typeof list)[number]) => e.vendorId ?? '';
    return groupBy(list, key).map((g) => {
      if (view === 'category') {
        const c = look.category.get(g.key);
        return { key: g.key, label: c?.name ?? 'Uncategorised', value: g.total, valueLabel: money(g.total, currency), sub: plural(g.count, 'item'), icon: <CategoryIcon category={c} size="sm" />, to: `/expenses?cat=${g.key}${rq}` };
      }
      const name = view === 'room' ? (g.key ? look.room.get(g.key)?.name : 'No room set') : g.key ? look.vendor.get(g.key)?.name : 'No vendor set';
      const Icon = view === 'room' ? MapPin : Store;
      return {
        key: g.key || 'none',
        label: name ?? 'Unknown',
        value: g.total,
        valueLabel: money(g.total, currency),
        sub: plural(g.count, 'item'),
        icon: (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sunken text-ink-2">
            <Icon className="h-4 w-4" />
          </span>
        ),
        to: `/expenses?${view}=${g.key || 'none'}${rq}`,
      };
    });
  }, [list, view, look, currency, rq]);

  const months = useMemo(() => monthlySeries(list, bounds.to ? { endMonth: bounds.to.slice(0, 7) } : {}), [list, bounds.to]);
  const methods = useMemo(() => paymentsByMethod(all, bounds), [all, bounds.from, bounds.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const methodTotal = methods.reduce((s, m) => s + m.total, 0);

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        title="Reports"
        subtitle="Where the money went"
        actions={
          <>
            <Button size="sm" icon={<Share2 className="h-4 w-4" />} onClick={() => void share()} disabled={!list.length}>
              Share
            </Button>
            <Button size="sm" icon={<Download className="h-4 w-4" />} onClick={exportCsv} disabled={!list.length}>
              Excel
            </Button>
            <Link to={`/report?${printParams.toString()}`}>
              <Button size="sm" icon={<Printer className="h-4 w-4" />} disabled={!list.length}>
                Print / PDF
              </Button>
            </Link>
          </>
        }
      />

      <RangePicker
        value={range}
        onChange={(r) => {
          const p = new URLSearchParams(params);
          rangeToParams(p, r);
          setParams(p, { replace: true });
        }}
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 [&>*]:min-w-0">
        {[
          { label: 'Total spent', value: money(t.total, currency) },
          { label: 'Paid', value: money(t.paid, currency) },
          { label: 'Balance due', value: money(t.due, currency) },
          { label: 'Expenses', value: String(t.count) },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <div className="text-sm text-ink-3">{s.label}</div>
            <div className="mt-0.5 truncate text-xl font-semibold text-ink sm:text-2xl">{s.value}</div>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Group by">
        {(
          [
            ['category', 'Category', Tag],
            ['room', 'Room / area', MapPin],
            ['vendor', 'Vendor', Store],
            ['month', 'Month', ChartColumn],
            ['method', 'Paid by', Wallet],
          ] as const
        ).map(([v, label, Icon]) => (
          <Chip key={v} active={view === v} onClick={() => setView(v)} icon={<Icon className="h-4 w-4" />}>
            {label}
          </Chip>
        ))}
      </div>

      {list.length === 0 && view !== 'method' ? (
        <Card>
          <EmptyState icon={<ChartColumn className="h-6 w-6" />} title="No expenses in this period" message="Pick a different date range." />
        </Card>
      ) : view === 'month' ? (
        <Card>
          <CardHeader title="Spending per month" subtitle="Based on expense dates" />
          <div className="px-3 pb-2 pt-3 sm:px-5">
            <ColumnChart
              ariaLabel="Spending per month"
              height={260}
              data={months.map((m) => ({ key: m.key, label: monthLabel(m.key, true), title: monthLabel(m.key), value: m.total, detail: plural(m.count, 'expense') }))}
              format={(v) => money(v, currency)}
              formatAxis={(v) => moneyCompact(v, currency)}
            />
          </div>
          <div className="overflow-x-auto border-t border-line">
            <table className="tnum w-full text-left text-[15px]">
              <thead>
                <tr className="text-xs font-semibold uppercase tracking-wide text-ink-3">
                  <th className="px-4 py-2.5 sm:px-5">Month</th>
                  <th className="px-3 py-2.5 text-right">Expenses</th>
                  <th className="px-3 py-2.5 text-right">Spent</th>
                  <th className="px-4 py-2.5 text-right sm:px-5">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...months].reverse().map((m) => (
                  <tr key={m.key}>
                    <td className="px-4 py-2.5 text-ink sm:px-5">
                      <Link className="hover:underline" to={`/expenses?range=custom&from=${m.key}-01&to=${endOfMonth(`${m.key}-01`)}`}>
                        {monthLabel(m.key)}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5 text-right text-ink-2">{m.count}</td>
                    <td className="px-3 py-2.5 text-right font-semibold text-ink">{money(m.total, currency)}</td>
                    <td className="px-4 py-2.5 text-right text-ink-2 sm:px-5">{money(m.due, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : view === 'method' ? (
        <Card>
          <CardHeader title="Payments by method" subtitle="Money actually paid out in this period (by payment date)" />
          <div className="px-4 pb-3 pt-2 sm:px-5">
            {methods.length === 0 ? (
              <EmptyState title="No payments in this period" />
            ) : (
              <BarList
                total={methodTotal}
                items={methods.map((m) => ({
                  key: m.key,
                  label: METHOD_LABELS[m.key as PaymentMethod] ?? m.key,
                  value: m.total,
                  valueLabel: money(m.total, currency),
                  sub: plural(m.count, 'payment'),
                  icon: (
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sunken text-ink-2">
                      <Wallet className="h-4 w-4" />
                    </span>
                  ),
                }))}
              />
            )}
          </div>
        </Card>
      ) : (
        <Card>
          <CardHeader
            title={view === 'category' ? 'Spending by category' : view === 'room' ? 'Spending by room / area' : 'Spending by vendor'}
            subtitle="Tap a row to see those expenses"
          />
          <div className="px-4 pb-3 pt-2 sm:px-5">
            <BarList total={t.total} items={breakdown} />
          </div>
        </Card>
      )}
    </div>
  );
}
