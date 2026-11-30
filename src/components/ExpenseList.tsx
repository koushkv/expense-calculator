import { useMemo, useState } from 'react';
import { Clock, Paperclip } from 'lucide-react';
import type { Expense } from '../lib/types';
import { useCurrency, useLookups, useMediaQuery } from '../lib/hooks';
import { dueOf, statusOf } from '../lib/calc';
import { dateFriendly, dateShort, money } from '../lib/format';
import { openExpense } from '../lib/ui';
import { CategoryIcon, StatusBadge } from './ui/Bits';
import { Button } from './ui/Button';

const PAGE = 120;

export function ExpenseRow({ e, showDate }: { e: Expense; showDate?: boolean }) {
  const currency = useCurrency();
  const look = useLookups();
  const cat = look.category.get(e.categoryId);
  const vendor = e.vendorId ? look.vendor.get(e.vendorId) : undefined;
  const room = e.roomId ? look.room.get(e.roomId) : undefined;
  const status = statusOf(e);
  const meta = [showDate ? dateShort(e.date) : null, vendor?.name ?? cat?.name, room?.name].filter(Boolean).join(' · ');
  return (
    <button type="button" onClick={() => openExpense(e.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-hover active:bg-hover sm:px-5">
      <CategoryIcon category={cat} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[15px] font-medium text-ink">{e.title}</span>
          {(e.receiptIds?.length ?? 0) > 0 && <Paperclip className="h-3.5 w-3.5 shrink-0 text-ink-3" aria-label="Has photo" />}
        </div>
        <div className="truncate text-sm text-ink-3">{meta}</div>
      </div>
      <div className="shrink-0 text-right">
        <div className="tnum text-[15px] font-semibold text-ink">{money(e.amount, currency)}</div>
        {status !== 'paid' && (
          <div className={`tnum inline-flex items-center gap-1 text-xs font-medium ${status === 'unpaid' ? 'text-bad' : 'text-warn'}`}>
            <Clock className="h-3 w-3" aria-hidden />
            Due {money(dueOf(e), currency)}
          </div>
        )}
      </div>
    </button>
  );
}

/** Phone: grouped by day with day totals. Desktop: a sortable-looking table. */
export function ExpenseList({ expenses, grouped = true }: { expenses: Expense[]; grouped?: boolean }) {
  const wide = useMediaQuery('(min-width: 1280px)');
  const [limit, setLimit] = useState(PAGE);
  const shown = expenses.slice(0, limit);
  const more = expenses.length - shown.length;

  return (
    <>
      {wide ? <ExpenseTable expenses={shown} /> : grouped ? <Grouped expenses={shown} /> : <Flat expenses={shown} />}
      {more > 0 && (
        <div className="border-t border-line p-3 text-center">
          <Button variant="ghost" onClick={() => setLimit((l) => l + PAGE * 2)}>
            Show {Math.min(more, PAGE * 2)} more
          </Button>
        </div>
      )}
    </>
  );
}

function Flat({ expenses }: { expenses: Expense[] }) {
  return (
    <ul className="divide-y divide-line">
      {expenses.map((e) => (
        <li key={e.id}>
          <ExpenseRow e={e} showDate />
        </li>
      ))}
    </ul>
  );
}

function Grouped({ expenses }: { expenses: Expense[] }) {
  const currency = useCurrency();
  const groups = useMemo(() => {
    const out: { date: string; items: Expense[]; total: number }[] = [];
    for (const e of expenses) {
      const last = out[out.length - 1];
      if (last && last.date === e.date) {
        last.items.push(e);
        last.total += e.amount;
      } else out.push({ date: e.date, items: [e], total: e.amount });
    }
    return out;
  }, [expenses]);
  // When sorted by amount the same date appears in several places: show a flat list instead.
  if (new Set(groups.map((g) => g.date)).size !== groups.length) return <Flat expenses={expenses} />;

  return (
    <div>
      {groups.map((g) => (
        <section key={g.date}>
          <div className="sticky top-14 z-[5] flex items-center justify-between border-y border-line bg-sunken/95 px-4 py-1.5 text-sm backdrop-blur first:border-t-0 sm:px-5 lg:top-0">
            <span className="font-semibold text-ink-2">{dateFriendly(g.date)}</span>
            <span className="tnum text-ink-3">{money(g.total, currency)}</span>
          </div>
          <ul className="divide-y divide-line">
            {g.items.map((e) => (
              <li key={e.id}>
                <ExpenseRow e={e} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ExpenseTable({ expenses }: { expenses: Expense[] }) {
  const currency = useCurrency();
  const look = useLookups();
  return (
    <div className="overflow-x-auto">
    <table className="w-full text-left text-[15px]">
      <thead>
        <tr className="border-b border-line text-xs font-semibold uppercase tracking-wide text-ink-3">
          <th className="px-5 py-2.5 font-semibold">Date</th>
          <th className="px-3 py-2.5 font-semibold">Item</th>
          <th className="px-3 py-2.5 font-semibold">Paid to</th>
          <th className="px-3 py-2.5 font-semibold">Room / Area</th>
          <th className="px-3 py-2.5 font-semibold">Status</th>
          <th className="px-5 py-2.5 text-right font-semibold">Amount</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {expenses.map((e) => {
          const cat = look.category.get(e.categoryId);
          const status = statusOf(e);
          return (
            <tr key={e.id} onClick={() => openExpense(e.id)} className="cursor-pointer transition-colors hover:bg-hover">
              <td className="tnum whitespace-nowrap px-5 py-3 text-ink-2">{dateShort(e.date)}{e.date.slice(0, 4) !== new Date().getFullYear().toString() ? ` ${e.date.slice(0, 4)}` : ''}</td>
              <td className="max-w-[20rem] px-3 py-2">
                <button type="button" className="flex w-full items-center gap-3 text-left" onClick={(ev) => { ev.stopPropagation(); openExpense(e.id); }}>
                  <CategoryIcon category={cat} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate font-medium text-ink">{e.title}</span>
                      {(e.receiptIds?.length ?? 0) > 0 && <Paperclip className="h-3.5 w-3.5 shrink-0 text-ink-3" aria-label="Has photo" />}
                    </span>
                    <span className="block truncate text-sm text-ink-3">{cat?.name}</span>
                  </span>
                </button>
              </td>
              <td className="max-w-[12rem] truncate px-3 py-3 text-ink-2">{e.vendorId ? look.vendor.get(e.vendorId)?.name : <span className="text-ink-3">—</span>}</td>
              <td className="max-w-[10rem] truncate px-3 py-3 text-ink-2">{e.roomId ? look.room.get(e.roomId)?.name : <span className="text-ink-3">—</span>}</td>
              <td className="px-3 py-3">
                <StatusBadge status={status} />
                {status !== 'paid' && <div className="tnum mt-0.5 text-xs text-ink-3">Due {money(dueOf(e), currency)}</div>}
              </td>
              <td className="tnum whitespace-nowrap px-5 py-3 text-right font-semibold text-ink">{money(e.amount, currency)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
    </div>
  );
}
