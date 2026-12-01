import { Paperclip, Clock, CircleDashed } from 'lucide-react';
import { dueOf, statusOf } from '../lib/calc';
import type { Expense } from '../lib/types';
import { useCurrency, useLookups } from '../lib/hooks';
import { dateShort, money } from '../lib/format';
import { openEditExpense } from '../lib/ui';
import { CategoryIcon } from './ui/CategoryIcon';

/** One expense in a list. Tap to view / change it. */
export function ExpenseRow({ e, showCategory = true }: { e: Expense; showCategory?: boolean }) {
  const currency = useCurrency();
  const look = useLookups();
  const cat = look.category.get(e.categoryId);
  const vendor = e.vendorId ? look.vendor.get(e.vendorId)?.name : undefined;
  const meta = [dateShort(e.date), showCategory ? cat?.name : undefined, vendor].filter(Boolean).join(' · ');
  return (
    <button type="button" onClick={() => openEditExpense(e.id)} className="group/row flex w-full items-center gap-3 pl-4 text-left transition-colors hover:bg-hover active:bg-hover">
      <CategoryIcon category={cat} />
      <span className="flex min-h-[64px] min-w-0 flex-1 items-center gap-3 border-b border-line py-2.5 pr-4 group-last/row:border-b-0">
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[17px] text-ink">{e.title}</span>
            {(e.receiptIds?.length ?? 0) > 0 && <Paperclip className="h-4 w-4 shrink-0 text-ink-3" aria-label="Has bill photo" />}
          </span>
          <span className="block truncate text-[15px] text-ink-2">{meta}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className="tnum block text-[17px] font-semibold text-ink">{money(e.amount, currency)}</span>
          <PaymentNote e={e} currency={currency} />
        </span>
      </span>
    </button>
  );
}

/** Under the amount: nothing when paid, otherwise what is still to pay (icon + words, never colour alone). */
export function PaymentNote({ e, currency }: { e: Expense; currency: string }) {
  const status = statusOf(e);
  if (status === 'paid') return null;
  return status === 'partial' ? (
    <span className="tnum inline-flex items-center gap-1 text-[13px] font-semibold text-warn">
      <Clock className="h-3.5 w-3.5" aria-hidden />
      {money(dueOf(e), currency)} to pay
    </span>
  ) : (
    <span className="tnum inline-flex items-center gap-1 text-[13px] font-semibold text-bad">
      <CircleDashed className="h-3.5 w-3.5" aria-hidden />
      {money(dueOf(e), currency)} to pay
    </span>
  );
}
