import { Paperclip } from 'lucide-react';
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
        <span className="tnum shrink-0 text-[17px] font-semibold text-ink">{money(e.amount, currency)}</span>
      </span>
    </button>
  );
}
