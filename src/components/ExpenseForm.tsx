import { useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { useCategories, useCurrency, useExpenses, useVendors } from '../lib/hooks';
import { closeEditor, useUI } from '../lib/ui';
import { setPrefs, usePrefs } from '../lib/prefs';
import { isValidISODate, today } from '../lib/dates';
import { evaluate, round2 } from '../lib/expr';
import { dateFriendly, dateLong, money } from '../lib/format';
import { canEdit, removeReceipt, useSync } from '../lib/sync';
import { Sheet } from './ui/Sheet';
import { Button } from './ui/Button';
import { Field, Input, Segmented, useFieldId } from './ui/Field';
import { paidOf, statusOf, STATUS_LABEL } from '../lib/calc';
import type { PaymentStatus } from '../lib/types';
import { AmountInput } from './AmountInput';
import { CategoryPills } from './CategoryPills';
import { ReceiptPicker } from './Receipts';
import { toast } from './ui/Toast';
import { confirm } from './ui/Confirm';

export function ExpenseEditor() {
  const editor = useUI((s) => s.editor);
  if (!editor) return null;
  return <ExpenseForm key={editor.key} id={editor.id} presetCategory={editor.categoryId} />;
}

const rowCls = 'flex min-h-[56px] items-center gap-3 border-b border-line px-4 last:border-b-0';
const rowInput = 'min-w-0 flex-1 bg-transparent py-3 text-right text-[17px] text-ink outline-none placeholder:text-ink-3';

function ExpenseForm({ id, presetCategory }: { id?: string; presetCategory?: string }) {
  const store = useStore.getState();
  const existing = useStore((s) => (id ? s.data.expenses.find((e) => e.id === id) : undefined));
  const currency = useCurrency();
  const categories = useCategories();
  const vendors = useVendors();
  const expenses = useExpenses();
  const lastCategoryId = usePrefs((s) => s.lastCategoryId);
  const user = useSync((s) => s.user);
  const readOnly = !canEdit(user);
  const editing = !!existing;
  const vendorNameOf = (vid?: string) => (vid ? (vendors.find((v) => v.id === vid)?.name ?? '') : '');

  const [amountText, setAmountText] = useState(existing ? String(existing.amount) : '');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [categoryId, setCategoryId] = useState(
    existing?.categoryId ?? presetCategory ?? (lastCategoryId && categories.some((c) => c.id === lastCategoryId) ? lastCategoryId : categories[0]?.id) ?? 'cat-misc',
  );
  const [categoryTouched, setCategoryTouched] = useState(editing || !!presetCategory);
  const [date, setDate] = useState(existing?.date ?? today());
  const [vendorName, setVendorName] = useState(vendorNameOf(existing?.vendorId));
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [receiptIds, setReceiptIds] = useState<string[]>(existing?.receiptIds ?? []);
  const [payMode, setPayMode] = useState<PaymentStatus>(existing ? statusOf(existing) : 'paid');
  const [paidText, setPaidText] = useState(existing && statusOf(existing) === 'partial' ? String(paidOf(existing)) : '');
  const [error, setError] = useState<string>();
  const [paidError, setPaidError] = useState<string>();

  const originalReceipts = useRef(existing?.receiptIds ?? []);
  const addedReceipts = useRef<string[]>([]);
  const amountRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const ids = { title: useFieldId(), date: useFieldId(), vendor: useFieldId(), notes: useFieldId(), amount: useFieldId(), paid: useFieldId() };
  const amountNow = evaluate(amountText);
  const paidNow = evaluate(paidText);

  const titleSuggestions = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const e of [...expenses].sort((a, b) => b.createdAt - a.createdAt)) {
      const k = e.title.trim().toLowerCase();
      if (k && !seen.has(k)) {
        seen.add(k);
        out.push(e.title.trim());
      }
      if (out.length >= 200) break;
    }
    return out;
  }, [expenses]);

  // Typing something entered before fills in its usual category and payee.
  const onTitle = (v: string) => {
    setTitle(v);
    if (editing) return;
    const match = expenses.filter((e) => e.title.trim().toLowerCase() === v.trim().toLowerCase()).sort((a, b) => b.createdAt - a.createdAt)[0];
    if (match) {
      if (!categoryTouched) setCategoryId(match.categoryId);
      if (!vendorName && match.vendorId) setVendorName(vendorNameOf(match.vendorId));
    }
  };

  const dirty = () => !editing && (amountText.trim() !== '' || title.trim() !== '' || notes.trim() !== '' || receiptIds.length > 0);

  const discardAndClose = async () => {
    if (dirty() && !(await confirm({ title: 'Discard this expense?', message: 'What you entered will not be saved.', confirmLabel: 'Discard', danger: true }))) return;
    addedReceipts.current.forEach((r) => void removeReceipt(r));
    closeEditor();
  };

  const save = () => {
    const amount = evaluate(amountText);
    if (!amount || amount <= 0) {
      setError('Enter the amount');
      amountRef.current?.focus();
      return;
    }
    let paid = amount;
    if (payMode === 'unpaid') paid = 0;
    if (payMode === 'partial') {
      const p = evaluate(paidText);
      if (p === null || p <= 0) return setPaidError('Enter how much has been paid so far');
      if (p >= amount) return setPaidError(`That is the full amount (${money(amount, currency)}). Choose “Paid” instead.`);
      paid = p;
    }
    setPaidError(undefined);
    const day = isValidISODate(date) ? date : today();
    const cat = categories.find((c) => c.id === categoryId);
    const vendorId = vendorName.trim() ? store.ensureVendor(vendorName) : undefined;
    const input = {
      date: day,
      title: title.trim() || cat?.name || 'Expense',
      amount: round2(amount),
      paid: round2(paid),
      categoryId,
      vendorId,
      notes: notes.trim() || undefined,
      receiptIds: receiptIds.length ? receiptIds : undefined,
    };
    originalReceipts.current.filter((r) => !receiptIds.includes(r)).forEach((r) => void removeReceipt(r));
    setPrefs({ lastCategoryId: categoryId });

    if (existing) {
      store.updateExpense(existing.id, { ...input, payments: existing.payments ?? [] });
      toast('Saved');
    } else {
      const created = store.addExpense({ ...input, payments: [], ...(user ? { addedBy: user.name } : {}) });
      toast(`Saved ${money(created.amount, currency)}`, { action: { label: 'Undo', onClick: () => useStore.getState().deleteExpense(created.id) } });
    }
    closeEditor();
  };

  const remove = async () => {
    if (!existing) return;
    if (!(await confirm({ title: 'Delete this expense?', message: `${existing.title} · ${money(existing.amount, currency)}`, confirmLabel: 'Delete', danger: true }))) return;
    useStore.getState().deleteExpense(existing.id);
    closeEditor();
    toast('Expense deleted', { action: { label: 'Undo', onClick: () => useStore.getState().restoreExpense(existing.id) } });
  };

  if (readOnly && existing) return <ExpenseView id={existing.id} />;

  return (
    <Sheet
      open
      onClose={() => void discardAndClose()}
      title={editing ? 'Edit Expense' : 'New Expense'}
      footer={
        <Button variant="primary" size="lg" block onClick={save}>
          {editing ? 'Save Changes' : 'Save Expense'}
        </Button>
      }
    >
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div>
          <AmountInput
            ref={amountRef}
            id={ids.amount}
            label="Amount"
            value={amountText}
            onChange={(v) => {
              setAmountText(v);
              if (error) setError(undefined);
            }}
            currency={currency}
            autoFocus={!editing}
            error={!!error}
          />
          {error && <p className="mt-2 text-center text-[15px] font-medium text-bad">{error}</p>}
        </div>

        <Field label="What for?" htmlFor={ids.title}>
          <Input
            id={ids.title}
            value={title}
            onChange={(e) => onTitle(e.target.value)}
            list={`${ids.title}-list`}
            placeholder="e.g. Cement, plumber, tiles"
            autoComplete="off"
            enterKeyHint="done"
            className="bg-surface"
          />
          <datalist id={`${ids.title}-list`}>
            {titleSuggestions.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </Field>

        <Field label="Category">
          <CategoryPills
            categories={categories}
            value={categoryId}
            onChange={(v) => {
              setCategoryId(v);
              setCategoryTouched(true);
            }}
          />
        </Field>

        <Field label="Payment" error={paidError}>
          <Segmented<PaymentStatus>
            ariaLabel="Payment"
            value={payMode}
            onChange={(v) => {
              setPayMode(v);
              setPaidError(undefined);
            }}
            options={[
              { value: 'paid', label: STATUS_LABEL.paid },
              { value: 'partial', label: STATUS_LABEL.partial },
              { value: 'unpaid', label: STATUS_LABEL.unpaid },
            ]}
          />
          {payMode === 'partial' && (
            <div className="space-y-2 rounded-[20px] bg-surface p-4">
              <label htmlFor={ids.paid} className="block text-[15px] font-semibold text-ink">
                Paid so far
              </label>
              <AmountInput id={ids.paid} variant="field" value={paidText} onChange={setPaidText} currency={currency} label="Paid so far" error={!!paidError} />
              {amountNow && paidNow !== null && paidNow > 0 && paidNow < amountNow && (
                <p className="tnum text-[17px] text-ink-2">
                  Balance to pay <b className="text-bad">{money(round2(amountNow - paidNow), currency)}</b>
                </p>
              )}
            </div>
          )}
          {payMode === 'unpaid' && amountNow ? (
            <div className="tnum rounded-[20px] bg-surface p-4 text-[17px] text-ink-2">
              Balance to pay <b className="text-bad">{money(amountNow, currency)}</b>
              <span className="block text-[15px]">Nothing paid yet. When you pay part of it, choose “Partly paid”.</span>
            </div>
          ) : null}
        </Field>

        <div className="overflow-hidden rounded-[20px] bg-surface">
          <div className={`${rowCls} relative`}>
            <span className="w-24 shrink-0 text-[17px] text-ink">Date</span>
            <button
              type="button"
              aria-label={`Date: ${dateFriendly(date)}. Change date`}
              onClick={() => {
                const el = dateRef.current;
                if (!el) return;
                try {
                  el.showPicker();
                } catch {
                  el.focus();
                  el.click();
                }
              }}
              className="min-w-0 flex-1 truncate py-3 text-right text-[17px] font-medium text-brand-ink"
            >
              {isValidISODate(date) ? dateFriendly(date) : 'Today'}
            </button>
            <input
              ref={dateRef}
              id={ids.date}
              type="date"
              value={date}
              max="2100-12-31"
              onChange={(e) => e.target.value && setDate(e.target.value)}
              tabIndex={-1}
              aria-hidden
              className="pointer-events-none absolute bottom-2 right-4 h-px w-px opacity-0"
            />
          </div>
          <label htmlFor={ids.vendor} className={rowCls}>
            <span className="w-24 shrink-0 text-[17px] text-ink">Paid to</span>
            <input id={ids.vendor} value={vendorName} onChange={(e) => setVendorName(e.target.value)} list={`${ids.vendor}-list`} placeholder="Optional" autoComplete="off" className={rowInput} />
            <datalist id={`${ids.vendor}-list`}>
              {vendors.map((v) => (
                <option key={v.id} value={v.name} />
              ))}
            </datalist>
          </label>
          <label htmlFor={ids.notes} className={rowCls}>
            <span className="w-24 shrink-0 text-[17px] text-ink">Note</span>
            <input id={ids.notes} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" autoComplete="off" className={rowInput} />
          </label>
        </div>

        <Field label="Bill photo">
          <ReceiptPicker
            ids={receiptIds}
            onAdd={(r) => {
              addedReceipts.current.push(r);
              setReceiptIds((x) => [...x, r]);
            }}
            onRemove={(r) => setReceiptIds((x) => x.filter((y) => y !== r))}
          />
        </Field>

        {existing?.addedBy && (
          <p className="text-center text-[15px] text-ink-2">
            Added by {existing.addedBy} · {dateLong(new Date(existing.createdAt).toISOString().slice(0, 10))}
          </p>
        )}
        {editing && (
          <Button variant="danger" size="lg" block onClick={() => void remove()}>
            Delete Expense
          </Button>
        )}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Sheet>
  );
}

/** Read-only details, for people who can only view. */
function ExpenseView({ id }: { id: string }) {
  const e = useStore((s) => s.data.expenses.find((x) => x.id === id));
  const currency = useCurrency();
  const categories = useCategories();
  const vendors = useVendors();
  if (!e) return null;
  const status = statusOf(e);
  const rows: [string, string | undefined][] = [
    ['Payment', status === 'paid' ? STATUS_LABEL.paid : `${STATUS_LABEL[status]} · balance ${money(e.amount - paidOf(e), currency)}`],
    ['Category', categories.find((c) => c.id === e.categoryId)?.name ?? 'Other'],
    ['Date', dateLong(e.date)],
    ['Paid to', e.vendorId ? vendors.find((v) => v.id === e.vendorId)?.name : undefined],
    ['Note', e.notes],
    ['Added by', e.addedBy],
  ];
  return (
    <Sheet open onClose={closeEditor} title="Expense" closeLabel="Done">
      <div className="space-y-5">
        <div className="rounded-[20px] bg-surface px-4 py-6 text-center">
          <div className="font-rounded text-[44px] font-bold leading-tight text-ink">{money(e.amount, currency)}</div>
          <div className="mt-1 text-[17px] text-ink-2">{e.title}</div>
        </div>
        <div className="overflow-hidden rounded-[20px] bg-surface">
          {rows
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k} className={rowCls}>
                <span className="w-24 shrink-0 text-[17px] text-ink">{k}</span>
                <span className="min-w-0 flex-1 py-3 text-right text-[17px] text-ink-2">{v}</span>
              </div>
            ))}
        </div>
        {(e.receiptIds?.length ?? 0) > 0 && (
          <Field label="Bill photo">
            <ReceiptPicker ids={e.receiptIds!} readOnly />
          </Field>
        )}
      </div>
    </Sheet>
  );
}
