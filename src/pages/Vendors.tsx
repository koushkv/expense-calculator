import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Plus, Search, Store, Phone, MessageCircle, Pencil, Trash, ChevronLeft, ChevronRight, Wallet } from 'lucide-react';
import { useCurrency, useExpenses, useVendors } from '../lib/hooks';
import { useStore } from '../lib/store';
import { groupBy, sortExpenses, totals } from '../lib/calc';
import { money, plural } from '../lib/format';
import { openNewExpense, openPayment, openVendorEditor } from '../lib/ui';
import { Card, EmptyState, PageHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { ExpenseList } from '../components/ExpenseList';
import { confirm } from '../components/ui/Confirm';
import { toast } from '../components/ui/Toast';

/** WhatsApp chat link. A plain 10-digit number is assumed to be a local Indian mobile when the currency is INR. */
export function waLink(phone: string, currency: string) {
  let digits = phone.replace(/[^\d]/g, '').replace(/^00/, '');
  if (currency === 'INR' && digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  if (currency === 'INR' && digits.length === 10) digits = `91${digits}`;
  return `https://wa.me/${digits}`;
}

export function Vendors() {
  const vendors = useVendors();
  const expenses = useExpenses();
  const currency = useCurrency();
  const [q, setQ] = useState('');

  const rows = useMemo(() => {
    const g = new Map(groupBy(expenses, (e) => e.vendorId ?? '').map((x) => [x.key, x]));
    const needle = q.trim().toLowerCase();
    return vendors
      .filter((v) => !needle || [v.name, v.role, v.phone].join(' ').toLowerCase().includes(needle))
      .map((v) => ({ v, g: g.get(v.id) }))
      .sort((a, b) => (b.g?.due ?? 0) - (a.g?.due ?? 0) || (b.g?.total ?? 0) - (a.g?.total ?? 0) || a.v.name.localeCompare(b.v.name));
  }, [vendors, expenses, q]);

  const totalDue = rows.reduce((s, r) => s + (r.g?.due ?? 0), 0);

  return (
    <div>
      <PageHeader
        title="Vendors & people"
        subtitle={vendors.length ? `${plural(vendors.length, 'vendor')} · ${money(totalDue, currency)} balance due` : 'Shops, contractors and workers you pay'}
        actions={
          <Button variant="primary" size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => openVendorEditor()}>
            Add vendor
          </Button>
        }
      />
      {vendors.length > 4 && (
        <label className="relative mb-4 block">
          <span className="sr-only">Search vendors</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-3" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, role or phone"
            className="h-11 w-full rounded-xl border border-line bg-surface pl-11 pr-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </label>
      )}
      <Card className="overflow-hidden">
        {vendors.length === 0 ? (
          <EmptyState
            icon={<Store className="h-6 w-6" />}
            title="No vendors yet"
            message="Vendors are added automatically when you type a name in “Paid to” while adding an expense. You can also add them here with their phone number."
            action={
              <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => openVendorEditor()}>
                Add vendor
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map(({ v, g }) => (
              <li key={v.id}>
                <Link to={`/vendors/${v.id}`} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-hover sm:px-5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-base font-semibold text-brand-ink">
                    {v.name.trim().charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium text-ink">{v.name}</div>
                    <div className="truncate text-sm text-ink-3">{[v.role, v.phone, g ? plural(g.count, 'bill') : 'No bills yet'].filter(Boolean).join(' · ')}</div>
                  </div>
                  <div className="tnum shrink-0 text-right">
                    <div className="text-[15px] font-semibold text-ink">{money(g?.total ?? 0, currency)}</div>
                    {g && g.due > 0 ? <div className="text-xs font-medium text-bad">Due {money(g.due, currency)}</div> : g ? <div className="text-xs text-good">Settled</div> : null}
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-ink-3" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export function VendorDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const vendor = useStore((s) => s.data.vendors.find((v) => v.id === id && !v.deleted));
  const all = useExpenses();
  const currency = useCurrency();
  const list = useMemo(() => sortExpenses(all.filter((e) => e.vendorId === id), 'newest'), [all, id]);
  const t = totals(list);

  if (!vendor) {
    return (
      <EmptyState
        icon={<Store className="h-6 w-6" />}
        title="Vendor not found"
        message="It may have been deleted."
        action={
          <Link to="/vendors">
            <Button>Back to vendors</Button>
          </Link>
        }
      />
    );
  }

  const remove = async () => {
    const ok = await confirm({
      title: `Delete ${vendor.name}?`,
      message: list.length ? `Their ${plural(list.length, 'expense')} will be kept, just without a vendor.` : undefined,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    useStore.getState().deleteVendor(vendor.id);
    toast('Vendor deleted');
    navigate('/vendors', { replace: true });
  };

  return (
    <div>
      <Link to="/vendors" className="mb-3 inline-flex items-center gap-1 rounded-lg py-1 pr-2 text-sm font-medium text-ink-2 hover:text-ink">
        <ChevronLeft className="h-4 w-4" /> All vendors
      </Link>
      <div className="mb-5 flex flex-wrap items-start gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xl font-semibold text-brand-ink">
          {vendor.name.trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-semibold tracking-tight text-ink">{vendor.name}</h1>
          <p className="text-[15px] text-ink-3">{[vendor.role, vendor.phone].filter(Boolean).join(' · ') || 'No contact details'}</p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          {vendor.phone && (
            <>
              <a href={`tel:${vendor.phone}`}>
                <Button size="sm" icon={<Phone className="h-4 w-4" />}>
                  Call
                </Button>
              </a>
              <a href={waLink(vendor.phone, currency)} target="_blank" rel="noreferrer">
                <Button size="sm" icon={<MessageCircle className="h-4 w-4" />}>
                  WhatsApp
                </Button>
              </a>
            </>
          )}
          <Button size="sm" icon={<Pencil className="h-4 w-4" />} onClick={() => openVendorEditor(vendor.id)}>
            Edit
          </Button>
          <Button size="sm" variant="ghost" className="text-bad hover:text-bad" icon={<Trash className="h-4 w-4" />} onClick={() => void remove()}>
            Delete
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {[
          { label: 'Total billed', value: t.total },
          { label: 'Paid', value: t.paid },
          { label: 'Balance due', value: t.due },
        ].map((s) => (
          <Card key={s.label} className="p-3 sm:p-4">
            <div className="text-xs text-ink-3 sm:text-sm">{s.label}</div>
            <div className={`mt-0.5 truncate text-base font-semibold sm:text-xl ${s.label === 'Balance due' && s.value > 0 ? 'text-bad' : 'text-ink'}`}>{money(s.value, currency)}</div>
          </Card>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {t.due > 0 && (
          <Button variant="primary" icon={<Wallet className="h-4 w-4" />} onClick={() => openPayment({ vendorId: vendor.id })}>
            Pay {vendor.name.split(' ')[0]}
          </Button>
        )}
        <Button icon={<Plus className="h-4 w-4" />} onClick={() => openNewExpense({ vendorId: vendor.id })}>
          Add expense
        </Button>
      </div>

      {vendor.notes && (
        <Card className="mt-4 p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-ink-3">Notes</div>
          <p className="mt-1 whitespace-pre-wrap text-[15px] text-ink">{vendor.notes}</p>
        </Card>
      )}

      <Card className="mt-4 overflow-hidden">
        <div className="border-b border-line px-4 py-3 text-sm font-semibold text-ink sm:px-5">Bills & expenses</div>
        {list.length === 0 ? <EmptyState title="No expenses for this vendor yet" /> : <ExpenseList expenses={list} grouped={false} />}
      </Card>
    </div>
  );
}
