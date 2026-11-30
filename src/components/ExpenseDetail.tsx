import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Copy, MapPin, Pencil, Phone, Plus, StickyNote, Store, Trash, Ruler, ChevronRight } from 'lucide-react';
import { useStore } from '../lib/store';
import { useCurrency, useLookups } from '../lib/hooks';
import { closeExpense, openEditExpense, openExpense, openPayment, useUI } from '../lib/ui';
import { dueOf, paidOf, statusOf } from '../lib/calc';
import { dateLong, money, number } from '../lib/format';
import { METHOD_LABELS } from '../lib/csv';
import { afterModalsSettle } from '../lib/modalHistory';
import { Sheet } from './ui/Sheet';
import { Button, IconButton } from './ui/Button';
import { CategoryIcon, StatusBadge } from './ui/Bits';
import { SegmentedBar } from './charts/SegmentedBar';
import { ReceiptThumb, ReceiptViewer } from './Receipts';
import { confirm } from './ui/Confirm';
import { toast } from './ui/Toast';

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <span className="mt-0.5 text-ink-3">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-medium uppercase tracking-wide text-ink-3">{label}</div>
        <div className="text-[15px] text-ink">{children}</div>
      </div>
    </div>
  );
}

export function ExpenseDetail() {
  const id = useUI((s) => s.detailId);
  const e = useStore((s) => (id ? s.data.expenses.find((x) => x.id === id && !x.deleted) : undefined));
  const currency = useCurrency();
  const look = useLookups();
  const navigate = useNavigate();
  const [viewing, setViewing] = useState<string>();

  if (!e) return null;
  const cat = look.category.get(e.categoryId);
  const vendor = e.vendorId ? look.vendor.get(e.vendorId) : undefined;
  const room = e.roomId ? look.room.get(e.roomId) : undefined;
  const paid = paidOf(e);
  const due = dueOf(e);
  const status = statusOf(e);

  const goVendor = () => {
    if (!vendor) return;
    closeExpense();
    afterModalsSettle(() => navigate(`/vendors/${vendor.id}`));
  };

  const remove = async () => {
    if (!(await confirm({ title: 'Delete this expense?', message: `${e.title} · ${money(e.amount, currency)}`, confirmLabel: 'Delete', danger: true }))) return;
    useStore.getState().deleteExpense(e.id);
    closeExpense();
    toast('Expense deleted', { action: { label: 'Undo', onClick: () => useStore.getState().restoreExpense(e.id) } });
  };

  const removePayment = async (pid: string, amount: number) => {
    if (!(await confirm({ title: 'Remove this payment?', message: `${money(amount, currency)} will be marked as not paid.`, confirmLabel: 'Remove', danger: true }))) return;
    useStore.getState().removePayment(e.id, pid);
  };

  const duplicate = () => {
    const copy = useStore.getState().duplicateExpense(e.id);
    if (copy) {
      toast('Copy created. Edit the details as needed.');
      openExpense(copy.id);
    }
  };

  return (
    <Sheet
      open
      onClose={closeExpense}
      title="Expense details"
      footer={
        <div className="flex gap-2">
          <IconButton label="Delete" onClick={() => void remove()} className="h-11 w-11 border border-line text-bad hover:bg-bad-soft hover:text-bad">
            <Trash className="h-5 w-5" />
          </IconButton>
          <Button onClick={duplicate} icon={<Copy className="h-4 w-4" />} className="px-3">
            <span className="hidden sm:inline">Duplicate</span>
            <span className="sm:hidden">Copy</span>
          </Button>
          <Button block variant="primary" onClick={() => openEditExpense(e.id)} icon={<Pencil className="h-4 w-4" />}>
            Edit
          </Button>
        </div>
      }
    >
      <div className="flex items-start gap-3">
        <CategoryIcon category={cat} size="lg" />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold leading-snug text-ink">{e.title}</h3>
          <p className="text-sm text-ink-3">{cat?.name ?? 'Uncategorised'}</p>
        </div>
      </div>

      <div className="mt-4 rounded-2xl bg-sunken p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-3xl font-semibold text-ink">{money(e.amount, currency)}</span>
          <StatusBadge status={status} />
        </div>
        {status !== 'unpaid' || e.amount > 0 ? (
          <div className="mt-3 space-y-2">
            <SegmentedBar
              label={`Paid ${money(paid, currency)}, due ${money(due, currency)}`}
              parts={[
                { label: 'Paid', value: Math.min(paid, e.amount), className: 'bg-series-1' },
                { label: 'Due', value: due, className: 'bg-series-2' },
              ]}
            />
            <div className="flex justify-between text-sm">
              <span className="inline-flex items-center gap-1.5 text-ink-2">
                <span className="h-2 w-2 rounded-full bg-series-1" /> Paid <b className="tnum text-ink">{money(paid, currency)}</b>
              </span>
              <span className="inline-flex items-center gap-1.5 text-ink-2">
                <span className="h-2 w-2 rounded-full bg-series-2" /> Due <b className="tnum text-ink">{money(due, currency)}</b>
              </span>
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-2 divide-y divide-line">
        <Row icon={<Calendar className="h-4 w-4" />} label="Date">
          {dateLong(e.date)}
        </Row>
        {vendor && (
          <Row icon={<Store className="h-4 w-4" />} label="Paid to">
            <div className="flex items-center gap-2">
              <button type="button" onClick={goVendor} className="inline-flex items-center gap-0.5 font-medium text-brand-ink hover:underline">
                {vendor.name}
                <ChevronRight className="h-4 w-4" />
              </button>
              {vendor.phone && (
                <a href={`tel:${vendor.phone}`} className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm text-ink-2 hover:bg-hover">
                  <Phone className="h-4 w-4" /> Call
                </a>
              )}
            </div>
          </Row>
        )}
        {room && (
          <Row icon={<MapPin className="h-4 w-4" />} label="Room / Area">
            {room.name}
          </Row>
        )}
        {e.quantity && e.rate ? (
          <Row icon={<Ruler className="h-4 w-4" />} label="Quantity × rate">
            <span className="tnum">
              {number(e.quantity)} {e.unit} × {money(e.rate, currency)}
            </span>
          </Row>
        ) : null}
        {e.notes && (
          <Row icon={<StickyNote className="h-4 w-4" />} label="Notes">
            <span className="whitespace-pre-wrap">{e.notes}</span>
          </Row>
        )}
      </div>

      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-sm font-semibold text-ink">Payments</h4>
          {due > 0 && (
            <Button size="sm" variant="soft" icon={<Plus className="h-4 w-4" />} onClick={() => openPayment({ expenseId: e.id })}>
              Record payment
            </Button>
          )}
        </div>
        {e.payments.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-3 py-4 text-center text-sm text-ink-3">No payment made yet.</p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {[...e.payments]
              .sort((a, b) => (a.date < b.date ? -1 : 1))
              .map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="tnum text-[15px] font-semibold text-ink">{money(p.amount, currency)}</div>
                    <div className="truncate text-sm text-ink-3">
                      {dateLong(p.date)} · {METHOD_LABELS[p.method] ?? p.method}
                      {p.note ? ` · ${p.note}` : ''}
                    </div>
                  </div>
                  <IconButton label="Remove payment" onClick={() => void removePayment(p.id, p.amount)} className="h-9 w-9 hover:text-bad">
                    <Trash className="h-4 w-4" />
                  </IconButton>
                </li>
              ))}
          </ul>
        )}
      </div>

      {(e.receiptIds?.length ?? 0) > 0 && (
        <div className="mt-5">
          <h4 className="mb-2 text-sm font-semibold text-ink">Bill / receipt photos</h4>
          <div className="flex flex-wrap gap-3">
            {e.receiptIds!.map((r) => (
              <ReceiptThumb key={r} id={r} onOpen={() => setViewing(r)} />
            ))}
          </div>
          <ReceiptViewer id={viewing} onClose={() => setViewing(undefined)} />
        </div>
      )}
    </Sheet>
  );
}
