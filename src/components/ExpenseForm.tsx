import { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Calculator as CalcIcon } from 'lucide-react';
import { useStore } from '../lib/store';
import { useCategories, useCurrency, useExpenses, useRooms, useVendors } from '../lib/hooks';
import { closeEditor, useUI } from '../lib/ui';
import { setPrefs, usePrefs } from '../lib/prefs';
import { addDays, isValidISODate, today } from '../lib/dates';
import { evaluate, round2 } from '../lib/expr';
import { money, number } from '../lib/format';
import { METHOD_LABELS } from '../lib/csv';
import { UNITS } from '../lib/defaults';
import { uid } from '../lib/id';
import { paidOf } from '../lib/calc';
import { removeReceipt } from '../lib/sync';
import type { Expense, Payment, PaymentMethod } from '../lib/types';
import { Sheet } from './ui/Sheet';
import { Button } from './ui/Button';
import { Chip, Field, Input, Segmented, Select, Textarea, useFieldId } from './ui/Field';
import { AmountInput } from './AmountInput';
import { CategoryPicker } from './CategoryPicker';
import { ReceiptPicker } from './Receipts';
import { toast } from './ui/Toast';
import { confirm } from './ui/Confirm';

type PayMode = 'full' | 'part' | 'none';
const METHODS = Object.keys(METHOD_LABELS) as PaymentMethod[];

export function ExpenseEditor() {
  const editor = useUI((s) => s.editor);
  if (!editor) return null;
  return <ExpenseForm key={editor.key} id={editor.id} defaults={editor.defaults} />;
}

function ExpenseForm({ id, defaults }: { id?: string; defaults?: NonNullable<ReturnType<typeof useUI.getState>['editor']>['defaults'] }) {
  const store = useStore.getState();
  const existing = useStore((s) => (id ? s.data.expenses.find((e) => e.id === id) : undefined));
  const currency = useCurrency();
  const categories = useCategories();
  const rooms = useRooms();
  const vendors = useVendors();
  const expenses = useExpenses();
  const prefs = usePrefs();
  const editing = !!existing;
  const multiPayments = (existing?.payments.length ?? 0) > 1;

  const initialPayMode = (): PayMode => {
    if (!existing) return 'full';
    const paid = paidOf(existing);
    return paid >= existing.amount - 0.004 ? 'full' : paid > 0 ? 'part' : 'none';
  };
  const vendorNameOf = (vid?: string) => (vid ? (vendors.find((v) => v.id === vid)?.name ?? '') : '');

  const [amountText, setAmountText] = useState(existing ? String(existing.amount) : defaults?.amount ? String(defaults.amount) : '');
  const [title, setTitle] = useState(existing?.title ?? defaults?.title ?? '');
  const [categoryId, setCategoryId] = useState(
    existing?.categoryId ??
      defaults?.categoryId ??
      (prefs.lastCategoryId && categories.some((c) => c.id === prefs.lastCategoryId) ? prefs.lastCategoryId : categories[0]?.id) ??
      'cat-misc',
  );
  const [categoryTouched, setCategoryTouched] = useState(editing || !!defaults?.categoryId);
  const [date, setDate] = useState(existing?.date ?? defaults?.date ?? today());
  const [payMode, setPayMode] = useState<PayMode>(initialPayMode);
  const [paidText, setPaidText] = useState(existing && initialPayMode() === 'part' ? String(paidOf(existing)) : '');
  const [method, setMethod] = useState<PaymentMethod>(existing?.payments[0]?.method ?? prefs.lastMethod ?? 'cash');
  const [vendorName, setVendorName] = useState(existing ? vendorNameOf(existing.vendorId) : (defaults?.vendorName ?? vendorNameOf(defaults?.vendorId)));
  const [roomId, setRoomId] = useState(existing?.roomId ?? defaults?.roomId ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [receiptIds, setReceiptIds] = useState<string[]>(existing?.receiptIds ?? []);
  const [useQty, setUseQty] = useState(!!(existing?.quantity && existing?.rate));
  const [qtyText, setQtyText] = useState(existing?.quantity ? String(existing.quantity) : '');
  const [unit, setUnit] = useState(existing?.unit ?? 'nos');
  const [rateText, setRateText] = useState(existing?.rate ? String(existing.rate) : '');
  const [more, setMore] = useState(!!(existing?.notes || existing?.quantity));
  const [errors, setErrors] = useState<{ amount?: string; date?: string; paid?: string }>({});

  const originalReceipts = useRef(existing?.receiptIds ?? []);
  const addedReceipts = useRef<string[]>([]);
  const amountRef = useRef<HTMLInputElement>(null);
  const ids = { title: useFieldId(), date: useFieldId(), vendor: useFieldId(), room: useFieldId(), notes: useFieldId(), paid: useFieldId(), amount: useFieldId(), qty: useFieldId(), unit: useFieldId(), rate: useFieldId() };

  const qty = evaluate(qtyText);
  const rate = evaluate(rateText);
  const qtyAmount = useQty && qty && rate ? round2(qty * rate) : null;
  const amount = useQty ? qtyAmount : evaluate(amountText);

  const recentCategories = useMemo(() => {
    const seen: string[] = [];
    for (const e of [...expenses].sort((a, b) => b.createdAt - a.createdAt)) {
      if (!seen.includes(e.categoryId)) seen.push(e.categoryId);
      if (seen.length >= 4) break;
    }
    return seen;
  }, [expenses]);

  const titleSuggestions = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const e of [...expenses].sort((a, b) => b.createdAt - a.createdAt)) {
      const k = e.title.trim().toLowerCase();
      if (k && !seen.has(k)) {
        seen.add(k);
        out.push(e.title.trim());
      }
      if (out.length >= 300) break;
    }
    return out;
  }, [expenses]);

  const onTitle = (v: string) => {
    setTitle(v);
    if (editing) return;
    const match = expenses.filter((e) => e.title.trim().toLowerCase() === v.trim().toLowerCase()).sort((a, b) => b.createdAt - a.createdAt)[0];
    if (match) {
      if (!categoryTouched) setCategoryId(match.categoryId);
      if (!vendorName && match.vendorId) setVendorName(vendorNameOf(match.vendorId));
      if (!roomId && match.roomId) setRoomId(match.roomId);
    }
  };

  const dirty = () =>
    !editing && (amountText.trim() !== '' || title.trim() !== '' || notes.trim() !== '' || receiptIds.length > 0 || qtyText !== '');

  const discardAndClose = async () => {
    if (dirty() && !(await confirm({ title: 'Discard this expense?', message: 'What you typed will not be saved.', confirmLabel: 'Discard', danger: true }))) return;
    addedReceipts.current.forEach((r) => void removeReceipt(r));
    closeEditor();
  };

  const save = (again: boolean) => {
    const errs: typeof errors = {};
    if (!amount || amount <= 0) errs.amount = useQty ? 'Enter quantity and rate.' : 'Enter the amount (numbers or a calculation like 450*12).';
    if (!isValidISODate(date)) errs.date = 'Pick a valid date.';
    let paidAmount = 0;
    if (amount && amount > 0 && !multiPayments) {
      if (payMode === 'full') paidAmount = amount;
      else if (payMode === 'part') {
        const p = evaluate(paidText);
        if (p === null || p < 0) errs.paid = 'Enter how much was paid.';
        else if (p > amount) errs.paid = `That is more than the total (${money(amount, currency)}).`;
        else paidAmount = p;
      }
    }
    setErrors(errs);
    if (Object.keys(errs).length) {
      if (errs.amount) amountRef.current?.focus();
      return;
    }

    const cat = categories.find((c) => c.id === categoryId);
    const vendorId = vendorName.trim() ? store.ensureVendor(vendorName) : undefined;
    let payments: Payment[];
    if (multiPayments && existing) payments = existing.payments;
    else {
      const prev = existing?.payments[0];
      payments =
        paidAmount > 0
          ? [{ id: prev?.id ?? uid(), date: prev && prev.date !== existing?.date ? prev.date : date, amount: round2(paidAmount), method, ...(prev?.note ? { note: prev.note } : {}) }]
          : [];
    }

    const input = {
      date,
      title: title.trim() || cat?.name || 'Expense',
      amount: round2(amount!),
      categoryId,
      roomId: roomId || undefined,
      vendorId,
      quantity: useQty && qty ? qty : undefined,
      unit: useQty && qty ? unit : undefined,
      rate: useQty && rate ? rate : undefined,
      notes: notes.trim() || undefined,
      receiptIds: receiptIds.length ? receiptIds : undefined,
      payments,
    };

    originalReceipts.current.filter((r) => !receiptIds.includes(r)).forEach((r) => void removeReceipt(r));
    setPrefs({ lastCategoryId: categoryId, lastMethod: method });

    if (existing) {
      store.updateExpense(existing.id, input);
      toast('Changes saved');
      closeEditor();
      return;
    }
    const created = store.addExpense(input as Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>);
    toast(`Saved ${money(created.amount, currency)} · ${created.title}`, {
      action: { label: 'Undo', onClick: () => useStore.getState().deleteExpense(created.id) },
    });
    if (again) {
      setAmountText('');
      setTitle('');
      setNotes('');
      setReceiptIds([]);
      setQtyText('');
      setRateText('');
      setPaidText('');
      setErrors({});
      addedReceipts.current = [];
      originalReceipts.current = [];
      setTimeout(() => amountRef.current?.focus(), 50);
    } else closeEditor();
  };

  return (
    <Sheet
      open
      onClose={() => void discardAndClose()}
      title={editing ? 'Edit expense' : 'Add expense'}
      footer={
        <div className="flex gap-3">
          {editing ? (
            <Button block onClick={() => void discardAndClose()}>
              Cancel
            </Button>
          ) : (
            <Button block onClick={() => save(true)}>
              Save &amp; add next
            </Button>
          )}
          <Button block variant="primary" onClick={() => save(false)}>
            Save
          </Button>
        </div>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          save(false);
        }}
      >
        <Field label="Amount" htmlFor={ids.amount} error={errors.amount}>
          {useQty ? (
            <div className="flex h-16 items-center rounded-2xl border border-line bg-sunken px-4">
              <span className="tnum text-3xl font-semibold text-ink">{qtyAmount ? money(qtyAmount, currency) : '—'}</span>
              <span className="ml-auto text-sm text-ink-3">from quantity × rate</span>
            </div>
          ) : (
            <AmountInput
              ref={amountRef}
              id={ids.amount}
              value={amountText}
              onChange={setAmountText}
              currency={currency}
              large
              autoFocus={!editing}
              error={!!errors.amount}
            />
          )}
        </Field>

        <Field label="What is it for?" htmlFor={ids.title} hint={!title ? 'e.g. Cement 20 bags, Plumber visit, Kitchen tiles' : undefined}>
          <Input id={ids.title} value={title} onChange={(e) => onTitle(e.target.value)} list={`${ids.title}-list`} placeholder="Short description" autoComplete="off" enterKeyHint="next" />
          <datalist id={`${ids.title}-list`}>
            {titleSuggestions.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </Field>

        <Field label="Category">
          <CategoryPicker
            categories={categories}
            value={categoryId}
            recent={recentCategories}
            onChange={(v) => {
              setCategoryId(v);
              setCategoryTouched(true);
            }}
          />
        </Field>

        <Field label="Date" htmlFor={ids.date} error={errors.date}>
          <div className="flex flex-wrap items-center gap-2">
            <Input id={ids.date} type="date" value={date} max="2100-12-31" onChange={(e) => setDate(e.target.value)} className="w-auto min-w-[11rem] flex-1 sm:flex-none" />
            <Chip active={date === today()} onClick={() => setDate(today())}>
              Today
            </Chip>
            <Chip active={date === addDays(today(), -1)} onClick={() => setDate(addDays(today(), -1))}>
              Yesterday
            </Chip>
          </div>
        </Field>

        <Field label="Payment" error={errors.paid}>
          {multiPayments && existing ? (
            <p className="rounded-xl bg-sunken px-3 py-2.5 text-sm text-ink-2">
              {existing.payments.length} payments recorded ({money(paidOf(existing), currency)} paid). Add or remove payments from the expense details.
            </p>
          ) : (
            <div className="space-y-3">
              <Segmented<PayMode>
                ariaLabel="Payment status"
                value={payMode}
                onChange={setPayMode}
                options={[
                  { value: 'full', label: 'Paid' },
                  { value: 'part', label: 'Part paid' },
                  { value: 'none', label: 'Not paid yet' },
                ]}
              />
              {payMode === 'part' && (
                <div>
                  <label htmlFor={ids.paid} className="mb-1.5 block text-sm text-ink-2">
                    Amount paid so far
                  </label>
                  <AmountInput id={ids.paid} value={paidText} onChange={setPaidText} currency={currency} error={!!errors.paid} />
                  {amount && evaluate(paidText) !== null && (evaluate(paidText) ?? 0) <= amount && (
                    <p className="mt-1.5 text-sm text-ink-3">Balance due: {money(round2(amount - (evaluate(paidText) ?? 0)), currency)}</p>
                  )}
                </div>
              )}
              {payMode !== 'none' && (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Paid by">
                  {METHODS.map((m) => (
                    <Chip key={m} active={method === m} onClick={() => setMethod(m)}>
                      {METHOD_LABELS[m]}
                    </Chip>
                  ))}
                </div>
              )}
            </div>
          )}
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Paid to / Vendor" htmlFor={ids.vendor} optional>
            <Input
              id={ids.vendor}
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              list={`${ids.vendor}-list`}
              placeholder="Shop or person"
              autoComplete="off"
            />
            <datalist id={`${ids.vendor}-list`}>
              {vendors.map((v) => (
                <option key={v.id} value={v.name}>
                  {v.role}
                </option>
              ))}
            </datalist>
          </Field>
          <Field label="Room / Area" htmlFor={ids.room} optional>
            <Select id={ids.room} value={roomId} onChange={(e) => setRoomId(e.target.value)}>
              <option value="">Not specific</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Bill / receipt photos" optional>
          <ReceiptPicker
            ids={receiptIds}
            onAdd={(r) => {
              addedReceipts.current.push(r);
              setReceiptIds((x) => [...x, r]);
            }}
            onRemove={(r) => setReceiptIds((x) => x.filter((y) => y !== r))}
          />
        </Field>

        <div className="rounded-2xl border border-line">
          <button
            type="button"
            onClick={() => setMore((m) => !m)}
            aria-expanded={more}
            className="flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left text-[15px] font-medium text-ink-2 hover:bg-hover"
          >
            <span>More details: quantity × rate, notes</span>
            {more ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
          </button>
          {more && (
            <div className="space-y-5 border-t border-line px-4 py-4">
              <div className="space-y-3">
                <label className="flex items-center gap-3 text-[15px] text-ink">
                  <input
                    type="checkbox"
                    checked={useQty}
                    onChange={(e) => {
                      setUseQty(e.target.checked);
                      if (!e.target.checked && qtyAmount) setAmountText(String(qtyAmount));
                    }}
                    className="h-5 w-5 rounded accent-[var(--brand)]"
                  />
                  <span className="inline-flex items-center gap-2">
                    <CalcIcon className="h-4 w-4 text-ink-3" />
                    Calculate amount from quantity × rate
                  </span>
                </label>
                {useQty && (
                  <div className="grid grid-cols-[1fr_auto] gap-3 sm:grid-cols-[1fr_8rem_1fr]">
                    <Field label="Quantity" htmlFor={ids.qty}>
                      <Input id={ids.qty} inputMode="decimal" value={qtyText} onChange={(e) => setQtyText(e.target.value)} placeholder="20" />
                    </Field>
                    <Field label="Unit" htmlFor={ids.unit}>
                      <Select id={ids.unit} value={unit} onChange={(e) => setUnit(e.target.value)}>
                        {[...new Set([...UNITS, unit])].map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label={`Rate per ${unit}`} htmlFor={ids.rate} className="col-span-2 sm:col-span-1">
                      <AmountInput id={ids.rate} value={rateText} onChange={setRateText} currency={currency} />
                    </Field>
                    {qty && rate ? (
                      <p className="tnum col-span-2 text-sm text-ink-2 sm:col-span-3">
                        {number(qty)} {unit} × {money(rate, currency)} = <span className="font-semibold text-ink">{money(round2(qty * rate), currency)}</span>
                      </p>
                    ) : null}
                  </div>
                )}
              </div>
              <Field label="Notes" htmlFor={ids.notes} optional>
                <Textarea id={ids.notes} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Bill number, brand, warranty, anything to remember…" rows={3} />
              </Field>
            </div>
          )}
        </div>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Sheet>
  );
}
