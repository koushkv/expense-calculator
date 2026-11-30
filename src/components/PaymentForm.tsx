import { useState } from 'react';
import { useStore } from '../lib/store';
import { useCurrency, useExpenses } from '../lib/hooks';
import { closePayment, useUI } from '../lib/ui';
import { dueOf } from '../lib/calc';
import { isValidISODate, today } from '../lib/dates';
import { evaluate } from '../lib/expr';
import { money } from '../lib/format';
import { METHOD_LABELS } from '../lib/csv';
import { setPrefs, usePrefs } from '../lib/prefs';
import type { PaymentMethod } from '../lib/types';
import { Sheet } from './ui/Sheet';
import { Button } from './ui/Button';
import { Chip, Field, Input, useFieldId } from './ui/Field';
import { AmountInput } from './AmountInput';
import { toast } from './ui/Toast';

const METHODS = Object.keys(METHOD_LABELS) as PaymentMethod[];

export function PaymentEditor() {
  const p = useUI((s) => s.payment);
  if (!p) return null;
  return <PaymentForm key={p.key} expenseId={p.expenseId} vendorId={p.vendorId} />;
}

/** Record a payment against one expense, or pay a vendor (applied to their oldest unpaid bills first). */
function PaymentForm({ expenseId, vendorId }: { expenseId?: string; vendorId?: string }) {
  const currency = useCurrency();
  const expense = useStore((s) => (expenseId ? s.data.expenses.find((e) => e.id === expenseId) : undefined));
  const vendor = useStore((s) => (vendorId ? s.data.vendors.find((v) => v.id === vendorId) : undefined));
  const expenses = useExpenses();
  const lastMethod = usePrefs((s) => s.lastMethod);
  const due = expense ? dueOf(expense) : expenses.filter((e) => e.vendorId === vendorId).reduce((s, e) => s + dueOf(e), 0);

  const [amountText, setAmountText] = useState(due > 0 ? String(Math.round(due * 100) / 100) : '');
  const [date, setDate] = useState(today());
  const [method, setMethod] = useState<PaymentMethod>(lastMethod ?? 'cash');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string>();
  const ids = { amount: useFieldId(), date: useFieldId(), note: useFieldId() };

  const save = () => {
    const amount = evaluate(amountText);
    if (!amount || amount <= 0) return setError('Enter the amount paid.');
    if (amount > due + 0.004) return setError(`That is more than the balance due (${money(due, currency)}).`);
    if (!isValidISODate(date)) return setError('Pick a valid date.');
    setPrefs({ lastMethod: method });
    if (expense) {
      useStore.getState().addPayment(expense.id, { amount, date, method, ...(note.trim() ? { note: note.trim() } : {}) });
    } else if (vendorId) {
      useStore.getState().payVendor(vendorId, amount, date, method, note.trim() || undefined);
    }
    toast(`Payment of ${money(amount, currency)} recorded`);
    closePayment();
  };

  return (
    <Sheet
      open
      onClose={closePayment}
      title={vendor ? `Pay ${vendor.name}` : 'Record payment'}
      subtitle={`Balance due: ${money(due, currency)}`}
      size="sm"
      footer={
        <div className="flex gap-3">
          <Button block onClick={closePayment}>
            Cancel
          </Button>
          <Button block variant="primary" onClick={save}>
            Save payment
          </Button>
        </div>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        {expense && <p className="text-[15px] text-ink-2">{expense.title}</p>}
        <Field label="Amount paid" htmlFor={ids.amount} error={error} hint={vendor ? 'Applied to the oldest unpaid bills first.' : undefined}>
          <AmountInput id={ids.amount} value={amountText} onChange={setAmountText} currency={currency} large autoFocus />
        </Field>
        <Field label="Date" htmlFor={ids.date}>
          <Input id={ids.date} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Paid by">
          <div className="flex flex-wrap gap-2">
            {METHODS.map((m) => (
              <Chip key={m} active={method === m} onClick={() => setMethod(m)}>
                {METHOD_LABELS[m]}
              </Chip>
            ))}
          </div>
        </Field>
        <Field label="Note" htmlFor={ids.note} optional>
          <Input id={ids.note} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. 2nd instalment, cheque no." />
        </Field>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Sheet>
  );
}
