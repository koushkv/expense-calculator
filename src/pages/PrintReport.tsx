import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, Printer } from 'lucide-react';
import { useCurrency, useExpenses, useLookups, useSettings } from '../lib/hooks';
import { dueOf, groupBy, paidOf, sortNewest, totals } from '../lib/calc';
import { today } from '../lib/dates';
import { dateLong, dateShort, money, percent } from '../lib/format';
import { Button } from '../components/ui/Button';
import { Logo } from '../components/Logo';

export function PrintReport() {
  const expenses = useExpenses();
  const look = useLookups();
  const settings = useSettings();
  const currency = useCurrency();
  const list = useMemo(() => sortNewest(expenses).reverse(), [expenses]);
  const t = totals(list);
  const byCat = groupBy(list, (e) => e.categoryId);
  const budget = settings.budget ?? 0;

  useEffect(() => {
    document.title = `${settings.projectName} – Expense report`;
  }, [settings.projectName]);

  return (
    <div className="min-h-dvh bg-surface text-ink">
      <div className="no-print sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-surface/90 px-3 py-2.5 backdrop-blur-xl">
        <Link to="/settings">
          <Button variant="plain" size="sm" icon={<ChevronLeft className="h-5 w-5" />} className="px-2">
            Back
          </Button>
        </Link>
        <Button size="sm" variant="primary" className="ml-auto" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
          Print or Save PDF
        </Button>
      </div>

      <article className="mx-auto max-w-3xl px-5 py-8 sm:px-8">
        <header className="flex items-start justify-between gap-4 border-b border-line pb-5">
          <div>
            <h1 className="text-[28px] font-bold tracking-tight">{settings.projectName}</h1>
            <p className="text-ink-2">
              Expense report · {dateLong(today())}
              {budget ? ` · Budget ${money(budget, currency)}` : ''}
            </p>
          </div>
          <Logo className="h-11 w-11 shrink-0" />
        </header>

        <section className="tnum mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 print:grid-cols-4">
          {[
            ['Spent', money(t.total, currency)],
            ['Paid', money(t.paid, currency)],
            ['To be paid', money(t.due, currency)],
            [budget && t.total > budget ? 'Over budget' : 'Budget left', budget ? money(Math.abs(budget - t.total), currency) : '—'],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl border border-line p-3">
              <div className="text-[13px] text-ink-2">{k}</div>
              <div className="text-[19px] font-bold">{v}</div>
            </div>
          ))}
        </section>

        <section className="break-inside-avoid">
          <h2 className="mb-2 mt-8 text-[17px] font-semibold">By category</h2>
          <table className="tnum w-full border-collapse text-[15px]">
            <tbody>
              {byCat.map((g) => (
                <tr key={g.key} className="border-b border-line">
                  <td className="py-2 pr-2">{look.category.get(g.key)?.name ?? 'Other'}</td>
                  <td className="px-2 py-2 text-right text-ink-2">{percent(t.total ? g.total / t.total : 0)}</td>
                  <td className="py-2 pl-2 text-right font-semibold">{money(g.total, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section>
          <h2 className="mb-2 mt-8 text-[17px] font-semibold">All expenses ({t.count})</h2>
          <div className="overflow-x-auto print:overflow-visible">
            <table className="tnum w-full min-w-[22rem] border-collapse text-[14px]">
              <thead>
                <tr className="border-b-2 border-ink/70 text-left">
                  <th className="py-1.5 pr-2">Date</th>
                  <th className="px-2 py-1.5">Item</th>
                  <th className="hidden px-2 py-1.5 sm:table-cell print:table-cell">Category</th>
                  <th className="hidden px-2 py-1.5 sm:table-cell print:table-cell">Paid to</th>
                  <th className="px-2 py-1.5 text-right">Amount</th>
                  <th className="py-1.5 pl-2 text-right">To pay</th>
                </tr>
              </thead>
              <tbody>
                {list.map((e) => (
                  <tr key={e.id} className="break-inside-avoid border-b border-line align-top">
                    <td className="whitespace-nowrap py-1.5 pr-2">
                      {dateShort(e.date)} {e.date.slice(2, 4)}
                    </td>
                    <td className="px-2 py-1.5">{e.title}</td>
                    <td className="hidden px-2 py-1.5 sm:table-cell print:table-cell">{look.category.get(e.categoryId)?.name}</td>
                    <td className="hidden px-2 py-1.5 sm:table-cell print:table-cell">{e.vendorId ? look.vendor.get(e.vendorId)?.name : ''}</td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-right font-medium">{money(e.amount, currency)}</td>
                    <td className="whitespace-nowrap py-1.5 pl-2 text-right">{dueOf(e) > 0 ? money(dueOf(e), currency) : paidOf(e) > 0 ? '–' : ''}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-ink/70 font-bold">
                  <td className="py-2 pr-2" colSpan={2}>
                    Total
                  </td>
                  <td className="hidden sm:table-cell print:table-cell" colSpan={2} />
                  <td className="whitespace-nowrap px-2 py-2 text-right">{money(t.total, currency)}</td>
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
