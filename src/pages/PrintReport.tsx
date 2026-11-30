import { useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Printer } from 'lucide-react';
import { useCurrency, useExpenses, useLookups, useSettings } from '../lib/hooks';
import { dueOf, filterByRange, groupBy, paidOf, sortExpenses, totals, type Group } from '../lib/calc';
import { resolveRange } from '../lib/dates';
import { dateLong, dateShort, money, percent } from '../lib/format';
import { rangeFromParams } from '../components/RangePicker';
import { rangeText } from '../lib/summary';
import { Button } from '../components/ui/Button';
import { Logo } from '../components/Logo';

function Table({ title, rows, total, currency, name }: { title: string; rows: Group[]; total: number; currency: string; name: (k: string) => string }) {
  if (!rows.length) return null;
  return (
    <section className="break-inside-avoid">
      <h2 className="mb-2 mt-8 text-base font-semibold">{title}</h2>
      <div className="overflow-x-auto print:overflow-visible">
      <table className="tnum w-full min-w-[30rem] border-collapse text-sm">
        <thead>
          <tr className="border-b-2 border-ink/80 text-left">
            <th className="py-1.5 pr-2">Name</th>
            <th className="px-2 py-1.5 text-right">Items</th>
            <th className="px-2 py-1.5 text-right">Amount</th>
            <th className="px-2 py-1.5 text-right">Paid</th>
            <th className="px-2 py-1.5 text-right">Due</th>
            <th className="py-1.5 pl-2 text-right">Share</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((g) => (
            <tr key={g.key || 'none'} className="border-b border-line">
              <td className="py-1.5 pr-2">{name(g.key)}</td>
              <td className="px-2 py-1.5 text-right">{g.count}</td>
              <td className="px-2 py-1.5 text-right font-medium">{money(g.total, currency)}</td>
              <td className="px-2 py-1.5 text-right">{money(g.paid, currency)}</td>
              <td className="px-2 py-1.5 text-right">{money(g.due, currency)}</td>
              <td className="py-1.5 pl-2 text-right">{percent(total ? g.total / total : 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </section>
  );
}

export function PrintReport() {
  const [params] = useSearchParams();
  const range = rangeFromParams(params);
  const all = useExpenses();
  const look = useLookups();
  const settings = useSettings();
  const currency = useCurrency();
  const bounds = resolveRange(range);
  const list = useMemo(() => sortExpenses(filterByRange(all, bounds), 'oldest'), [all, bounds.from, bounds.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = totals(list);

  useEffect(() => {
    document.title = `${settings.projectName} – Expense report`;
  }, [settings.projectName]);

  return (
    <div className="min-h-dvh bg-surface text-ink">
      <div className="no-print sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur">
        <Link to={`/reports?${params.toString()}`}>
          <Button size="sm" variant="ghost" icon={<ChevronLeft className="h-4 w-4" />}>
            Back
          </Button>
        </Link>
        <span className="hidden text-sm text-ink-3 sm:inline">Tip: choose “Save as PDF” in the print window to get a PDF file.</span>
        <Button size="sm" variant="primary" className="ml-auto" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
          Print / Save PDF
        </Button>
      </div>

      <article className="mx-auto max-w-4xl px-5 py-8 sm:px-8">
        <header className="flex items-start justify-between gap-4 border-b border-line pb-5">
          <div>
            <h1 className="text-2xl font-semibold">{settings.projectName}</h1>
            <p className="text-ink-2">Expense report · {rangeText(range)}</p>
            <p className="text-sm text-ink-3">Prepared on {dateLong(new Date().toISOString().slice(0, 10))}</p>
          </div>
          <Logo className="h-10 w-10 shrink-0" />
        </header>

        <section className="tnum mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            ['Total spent', money(t.total, currency)],
            ['Paid', money(t.paid, currency)],
            ['Balance due', money(t.due, currency)],
            ['Expenses', String(t.count)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl border border-line p-3">
              <div className="text-xs text-ink-3">{k}</div>
              <div className="text-lg font-semibold">{v}</div>
            </div>
          ))}
        </section>
        {settings.budget && range.preset === 'all' ? (
          <p className="mt-3 text-sm text-ink-2">
            Budget {money(settings.budget, currency)} · {percent(t.total / settings.budget)} used ·{' '}
            {t.total > settings.budget ? `${money(t.total - settings.budget, currency)} over budget` : `${money(settings.budget - t.total, currency)} remaining`}
          </p>
        ) : null}

        <Table title="By category" rows={groupBy(list, (e) => e.categoryId)} total={t.total} currency={currency} name={(k) => look.category.get(k)?.name ?? 'Uncategorised'} />
        <Table title="By room / area" rows={groupBy(list, (e) => e.roomId ?? '')} total={t.total} currency={currency} name={(k) => (k ? (look.room.get(k)?.name ?? '—') : 'Not specific')} />
        <Table title="By vendor" rows={groupBy(list, (e) => e.vendorId ?? '')} total={t.total} currency={currency} name={(k) => (k ? (look.vendor.get(k)?.name ?? '—') : 'No vendor')} />

        <section>
          <h2 className="mb-2 mt-8 text-base font-semibold">All expenses</h2>
          <div className="overflow-x-auto print:overflow-visible">
          <table className="tnum w-full min-w-[22rem] border-collapse text-sm">
            <thead>
              <tr className="border-b-2 border-ink/80 text-left">
                <th className="py-1.5 pr-2">Date</th>
                <th className="px-2 py-1.5">Item</th>
                <th className="hidden px-2 py-1.5 sm:table-cell print:table-cell">Category</th>
                <th className="hidden px-2 py-1.5 sm:table-cell print:table-cell">Vendor</th>
                <th className="px-2 py-1.5 text-right">Amount</th>
                <th className="px-2 py-1.5 text-right">Paid</th>
                <th className="py-1.5 pl-2 text-right">Due</th>
              </tr>
            </thead>
            <tbody>
              {list.map((e) => (
                <tr key={e.id} className="break-inside-avoid border-b border-line align-top">
                  <td className="whitespace-nowrap py-1.5 pr-2">{dateShort(e.date)} {e.date.slice(2, 4)}</td>
                  <td className="px-2 py-1.5">
                    {e.title}
                    {e.quantity && e.rate ? <span className="text-ink-3"> ({e.quantity} {e.unit} × {money(e.rate, currency)})</span> : null}
                  </td>
                  <td className="hidden px-2 py-1.5 sm:table-cell print:table-cell">{look.category.get(e.categoryId)?.name}</td>
                  <td className="hidden px-2 py-1.5 sm:table-cell print:table-cell">{e.vendorId ? look.vendor.get(e.vendorId)?.name : ''}</td>
                  <td className="whitespace-nowrap px-2 py-1.5 text-right font-medium">{money(e.amount, currency)}</td>
                  <td className="whitespace-nowrap px-2 py-1.5 text-right">{money(paidOf(e), currency)}</td>
                  <td className="whitespace-nowrap py-1.5 pl-2 text-right">{dueOf(e) ? money(dueOf(e), currency) : '–'}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-ink/80 font-semibold">
                <td className="py-2 pr-2" colSpan={2}>
                  Total
                </td>
                <td className="hidden sm:table-cell print:table-cell" colSpan={2} />
                <td className="whitespace-nowrap px-2 py-2 text-right">{money(t.total, currency)}</td>
                <td className="whitespace-nowrap px-2 py-2 text-right">{money(t.paid, currency)}</td>
                <td className="whitespace-nowrap py-2 pl-2 text-right">{money(t.due, currency)}</td>
              </tr>
            </tfoot>
          </table>
          </div>
        </section>
      </article>
    </div>
  );
}
