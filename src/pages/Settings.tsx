import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Plus, Pencil, Trash, Download, Upload, FileSpreadsheet, Cloud, RefreshCw, LogOut, Smartphone, Sun, Moon, Monitor, KeyRound, Info, Share, CircleCheck,
} from 'lucide-react';
import { useCategories, useCurrency, useExpenses, useRooms, useSettings } from '../lib/hooks';
import { useStore } from '../lib/store';
import { setPrefs, usePrefs, type ThemePref } from '../lib/prefs';
import { CURRENCIES, money, plural, timeAgo } from '../lib/format';
import { CATEGORY_ICONS, COLOR_SWATCH } from '../lib/icons';
import { connect, disconnect, syncNow, useSync } from '../lib/sync';
import { createBackup, readBackup } from '../lib/backup';
import { csvTemplate, defaultDateOrder, downloadFile, expensesToCsv, importExpensesCsv, safeFileName, type CsvImportResult, type DateOrder } from '../lib/csv';
import { installApp, isIOS, useInstall } from '../lib/install';
import { today } from '../lib/dates';
import type { AppData, Category, ColorKey, Room } from '../lib/types';
import { Card, PageHeader } from '../components/ui/Card';
import { Button, IconButton } from '../components/ui/Button';
import { Field, Input, Segmented, Select, useFieldId } from '../components/ui/Field';
import { CategoryIcon } from '../components/ui/Bits';
import { Sheet } from '../components/ui/Sheet';
import { AmountInput } from '../components/AmountInput';
import { confirm } from '../components/ui/Confirm';
import { toast } from '../components/ui/Toast';
import { evaluate } from '../lib/expr';

function Section({ id, title, description, children }: { id?: string; title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <Card as="section" className="scroll-mt-20 p-4 sm:p-6">
      <div id={id} className="scroll-mt-24" />
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      {description && <p className="mt-0.5 text-[15px] text-ink-3">{description}</p>}
      <div className="mt-4">{children}</div>
    </Card>
  );
}

export function Settings() {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    return () => clearTimeout(t);
  }, [hash]);

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader title="Settings" />
      <ProjectSection />
      <SyncSection />
      <BackupSection />
      <CategoriesSection />
      <RoomsSection />
      <AppearanceSection />
      <InstallSection />
      <DangerSection />
      <p className="flex items-center justify-center gap-1.5 pb-2 text-center text-sm text-ink-3">
        <Info className="h-4 w-4" /> Expense Calculator v{__APP_VERSION__} · Your data is saved on this device{useSync.getState().connected ? ' and synced' : ''}.
      </p>
    </div>
  );
}

function ProjectSection() {
  const settings = useSettings();
  const [name, setName] = useState(settings.projectName);
  const ids = { name: useFieldId(), cur: useFieldId(), start: useFieldId() };
  useEffect(() => setName(settings.projectName), [settings.projectName]);
  const saveName = () => {
    const n = name.trim();
    if (n && n !== settings.projectName) {
      useStore.getState().updateSettings({ projectName: n });
      toast('Project name saved');
    } else setName(settings.projectName);
  };
  return (
    <Section title="Project">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Project name" htmlFor={ids.name}>
          <Input id={ids.name} value={name} onChange={(e) => setName(e.target.value)} onBlur={saveName} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
        </Field>
        <Field label="Currency" htmlFor={ids.cur}>
          <Select id={ids.cur} value={settings.currency} onChange={(e) => useStore.getState().updateSettings({ currency: e.target.value })}>
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Work started on" htmlFor={ids.start} optional>
          <Input id={ids.start} type="date" value={settings.startDate ?? ''} onChange={(e) => useStore.getState().updateSettings({ startDate: e.target.value || undefined })} />
        </Field>
        <Field label="Total budget" hint="Change it on the Budget page.">
          <div className="flex h-11 items-center rounded-xl bg-sunken px-3 text-base text-ink">{settings.budget ? money(settings.budget, settings.currency) : 'Not set'}</div>
        </Field>
      </div>
    </Section>
  );
}

function AppearanceSection() {
  const theme = usePrefs((s) => s.theme);
  return (
    <Section title="Appearance" description="Saved on this device only.">
      <Segmented<ThemePref>
        ariaLabel="Theme"
        className="max-w-md"
        value={theme}
        onChange={(t) => setPrefs({ theme: t })}
        options={[
          { value: 'system', label: <span className="inline-flex items-center gap-1.5"><Monitor className="h-4 w-4" />Auto</span> },
          { value: 'light', label: <span className="inline-flex items-center gap-1.5"><Sun className="h-4 w-4" />Light</span> },
          { value: 'dark', label: <span className="inline-flex items-center gap-1.5"><Moon className="h-4 w-4" />Dark</span> },
        ]}
      />
    </Section>
  );
}

// ---- Sync ---------------------------------------------------------------------------------

function SyncSection() {
  const { available, connected, status, lastSyncAt, error } = useSync();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const id = useFieldId();

  const doConnect = async () => {
    setBusy(true);
    setErr(undefined);
    const r = await connect(code);
    setBusy(false);
    if (r.ok) {
      setCode('');
      toast('This device is now synced');
    } else setErr(r.error);
  };

  const passcodeForm = (
    <form
      className="flex flex-col gap-3 sm:flex-row sm:items-start"
      onSubmit={(e) => {
        e.preventDefault();
        void doConnect();
      }}
    >
      <Field htmlFor={id} error={err} className="flex-1">
        <Input id={id} type="password" autoComplete="current-password" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Passcode" />
      </Field>
      <Button type="submit" variant="primary" disabled={busy || !code.trim()} icon={busy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}>
        Connect
      </Button>
    </form>
  );

  return (
    <Section id="sync" title="Sync across devices" description="Use the same data on the computer and on the phone.">
      {available === null && !connected ? (
        <p className="text-[15px] text-ink-3">Checking…</p>
      ) : !available && !connected ? (
        <div className="space-y-2 rounded-xl bg-sunken p-4 text-[15px] text-ink-2">
          <p className="flex items-center gap-2 font-medium text-ink">
            <Cloud className="h-5 w-5 text-ink-3" /> Sync is not switched on for this website yet
          </p>
          <p>
            Everything is saved on this device and works offline. To use the app on several devices, the person who set up this website can switch on cloud sync in a few minutes (see “Sync across devices” in the README).
            Until then, use <b>Download backup</b> and <b>Restore</b> to move data between devices.
          </p>
        </div>
      ) : connected && status !== 'unauthorized' ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl bg-sunken p-4">
            {status === 'syncing' ? <RefreshCw className="mt-0.5 h-5 w-5 animate-spin text-brand-ink" /> : status === 'idle' ? <CircleCheck className="mt-0.5 h-5 w-5 text-good" /> : <Cloud className="mt-0.5 h-5 w-5 text-warn" />}
            <div className="text-[15px]">
              <div className="font-medium text-ink">
                {status === 'syncing' ? 'Syncing…' : status === 'idle' ? 'This device is synced' : status === 'offline' ? 'Offline – changes will sync when back online' : 'Could not reach the cloud just now'}
              </div>
              <div className="text-ink-3">{lastSyncAt ? `Last synced ${timeAgo(lastSyncAt)}` : 'Not synced yet'}{error && status === 'error' ? ` · ${error}` : ''}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button icon={<RefreshCw className="h-4 w-4" />} onClick={() => void syncNow()} disabled={status === 'syncing'}>
              Sync now
            </Button>
            <Button
              variant="ghost"
              icon={<LogOut className="h-4 w-4" />}
              onClick={async () => {
                if (await confirm({ title: 'Disconnect this device?', message: 'Data stays on this device but will no longer sync. You can connect again with the passcode.', confirmLabel: 'Disconnect' })) disconnect();
              }}
            >
              Disconnect
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-[15px] text-ink-2">
            {status === 'unauthorized'
              ? 'The passcode was changed. Enter the new passcode to keep syncing.'
              : 'Enter the passcode to connect this device. Anything already on this device will be combined with the synced data.'}
          </p>
          {passcodeForm}
        </div>
      )}
    </Section>
  );
}

// ---- Backup / import --------------------------------------------------------------------

function BackupSection() {
  const backupInput = useRef<HTMLInputElement>(null);
  const csvInput = useRef<HTMLInputElement>(null);
  const settings = useSettings();
  const expenses = useExpenses();
  const [busy, setBusy] = useState(false);
  const [restore, setRestore] = useState<{ data: AppData; photos: number }>();
  const [csv, setCsv] = useState<{ text: string; order: DateOrder; result: CsvImportResult }>();
  const name = safeFileName(settings.projectName);

  const download = async () => {
    setBusy(true);
    try {
      const b = await createBackup(useStore.getState().data);
      downloadFile(`${name}-backup-${today()}.json`, JSON.stringify(b), 'application/json');
      toast('Backup downloaded');
    } catch {
      toast('Could not create the backup.', { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const onBackupFile = async (f?: File) => {
    if (!f) return;
    try {
      setRestore(await readBackup(await f.text()));
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not read the file.', { tone: 'error' });
    } finally {
      if (backupInput.current) backupInput.current.value = '';
    }
  };

  const onCsvFile = async (f?: File) => {
    if (!f) return;
    const text = await f.text();
    const order = defaultDateOrder();
    setCsv({ text, order, result: importExpensesCsv(text, useStore.getState().data, order) });
    if (csvInput.current) csvInput.current.value = '';
  };

  return (
    <Section id="backup" title="Backup, export & import" description="Keep a copy of your data, open it in Excel, or bring in an existing list.">
      <div className="grid gap-3 sm:grid-cols-2">
        <ActionTile icon={<Download className="h-5 w-5" />} title="Download backup" text="Everything, including bill photos, in one file." onClick={() => void download()} disabled={busy} />
        <ActionTile icon={<Upload className="h-5 w-5" />} title="Restore from backup" text="Open a backup file downloaded earlier." onClick={() => backupInput.current?.click()} />
        <ActionTile
          icon={<FileSpreadsheet className="h-5 w-5" />}
          title="Export to Excel (CSV)"
          text={`${plural(expenses.length, 'expense')} as a spreadsheet.`}
          onClick={() => downloadFile(`${name}-expenses.csv`, expensesToCsv(expenses, useStore.getState().data), 'text/csv;charset=utf-8')}
          disabled={!expenses.length}
        />
        <div id="import" className="scroll-mt-24">
          <ActionTile icon={<Upload className="h-5 w-5" />} title="Import from Excel (CSV)" text="Add expenses from a spreadsheet saved as CSV." onClick={() => csvInput.current?.click()} />
        </div>
      </div>
      <p className="mt-3 text-sm text-ink-3">
        For importing, the sheet needs at least <b>Date</b> and <b>Amount</b> columns. Item, Category, Room, Vendor, Paid and Payment method are picked up if present.{' '}
        <button type="button" className="font-medium text-brand-ink hover:underline" onClick={() => downloadFile('expense-import-template.csv', csvTemplate(), 'text/csv;charset=utf-8')}>
          Download a template
        </button>
        .
      </p>
      <input ref={backupInput} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onBackupFile(e.target.files?.[0])} />
      <input ref={csvInput} type="file" accept=".csv,text/csv,text/plain" className="hidden" onChange={(e) => void onCsvFile(e.target.files?.[0])} />

      {restore && (
        <Sheet
          open
          onClose={() => setRestore(undefined)}
          title="Restore backup"
          size="sm"
          footer={
            <div className="flex flex-col gap-2">
              <Button
                variant="primary"
                block
                onClick={() => {
                  useStore.getState().importData(restore.data, 'merge');
                  setRestore(undefined);
                  toast('Backup combined with your data');
                }}
              >
                Combine with current data
              </Button>
              <Button
                variant="danger"
                block
                onClick={async () => {
                  if (!(await confirm({ title: 'Replace everything?', message: 'All current expenses, vendors and settings will be replaced by the backup.', confirmLabel: 'Replace', danger: true }))) return;
                  useStore.getState().importData(restore.data, 'replace');
                  setRestore(undefined);
                  toast('Backup restored');
                }}
              >
                Replace current data
              </Button>
              <Button block variant="ghost" onClick={() => setRestore(undefined)}>
                Cancel
              </Button>
            </div>
          }
        >
          <div className="space-y-1 text-[15px] text-ink-2">
            <p>
              <b className="text-ink">{restore.data.settings.projectName}</b>
            </p>
            <p>
              {plural(restore.data.expenses.filter((e) => !e.deleted).length, 'expense')}, {plural(restore.data.vendors.filter((v) => !v.deleted).length, 'vendor')}
              {restore.photos ? `, ${plural(restore.photos, 'photo')}` : ''}.
            </p>
            <p className="pt-2 text-ink-3">“Combine” keeps everything and adds what's missing (safe). “Replace” makes the app exactly like the backup.</p>
          </div>
        </Sheet>
      )}

      {csv && (
        <Sheet
          open
          onClose={() => setCsv(undefined)}
          title="Import from spreadsheet"
          footer={
            <div className="flex gap-3">
              <Button block onClick={() => setCsv(undefined)}>
                Cancel
              </Button>
              <Button
                block
                variant="primary"
                disabled={!csv.result.imported}
                onClick={() => {
                  const cur = useStore.getState().data;
                  useStore.getState().importData({ ...cur, ...csv.result.data }, 'merge');
                  toast(`${plural(csv.result.imported, 'expense')} imported`);
                  setCsv(undefined);
                }}
              >
                Import {csv.result.imported || ''}
              </Button>
            </div>
          }
        >
          <div className="space-y-4 text-[15px]">
            {csv.result.missingColumns.length ? (
              <p className="rounded-xl bg-bad-soft p-3 text-bad">
                Could not find the {csv.result.missingColumns.join(' and ')} column{csv.result.missingColumns.length > 1 ? 's' : ''}. Make sure the first row has column names like “Date” and “Amount”.
              </p>
            ) : (
              <>
                <p className="text-ink">
                  Ready to import <b>{plural(csv.result.imported, 'expense')}</b> totalling{' '}
                  <b>{money(csv.result.data.expenses.reduce((s, e) => s + e.amount, 0), settings.currency)}</b>.
                </p>
                {(csv.result.data.categories.length > 0 || csv.result.data.vendors.length > 0 || csv.result.data.rooms.length > 0) && (
                  <p className="text-ink-2">
                    New: {[csv.result.data.categories.length && plural(csv.result.data.categories.length, 'category', 'categories'), csv.result.data.vendors.length && plural(csv.result.data.vendors.length, 'vendor'), csv.result.data.rooms.length && plural(csv.result.data.rooms.length, 'room')].filter(Boolean).join(', ')}.
                  </p>
                )}
                <Field label="Dates in the file are written as">
                  <Segmented<DateOrder>
                    value={csv.order}
                    onChange={(order) => setCsv({ ...csv, order, result: importExpensesCsv(csv.text, useStore.getState().data, order) })}
                    options={[
                      { value: 'dmy', label: 'Day / Month / Year' },
                      { value: 'mdy', label: 'Month / Day / Year' },
                    ]}
                  />
                </Field>
                {csv.result.data.expenses.length > 0 && (
                  <div className="rounded-xl border border-line">
                    <div className="border-b border-line px-3 py-2 text-sm font-medium text-ink-2">First rows</div>
                    <ul className="divide-y divide-line text-sm">
                      {csv.result.data.expenses.slice(0, 5).map((e) => (
                        <li key={e.id} className="flex justify-between gap-3 px-3 py-2">
                          <span className="truncate">
                            <span className="tnum text-ink-3">{e.date}</span> · {e.title}
                          </span>
                          <span className="tnum shrink-0 font-medium">{money(e.amount, settings.currency)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {csv.result.skipped.length > 0 && (
                  <div className="rounded-xl bg-warn-soft p-3 text-sm text-warn">
                    <b>{plural(csv.result.skipped.length, 'row')} will be skipped:</b>
                    <ul className="mt-1 list-disc pl-5">
                      {csv.result.skipped.slice(0, 6).map((s) => (
                        <li key={s.line}>
                          Row {s.line}: {s.reason}
                        </li>
                      ))}
                      {csv.result.skipped.length > 6 && <li>…and {csv.result.skipped.length - 6} more</li>}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>
        </Sheet>
      )}
    </Section>
  );
}

function ActionTile({ icon, title, text, onClick, disabled }: { icon: ReactNode; title: string; text: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-full w-full items-start gap-3 rounded-xl border border-line p-4 text-left transition-colors hover:bg-hover disabled:opacity-50"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">{icon}</span>
      <span>
        <span className="block font-semibold text-ink">{title}</span>
        <span className="block text-sm text-ink-3">{text}</span>
      </span>
    </button>
  );
}

// ---- Categories & rooms -------------------------------------------------------------------

function CategoriesSection() {
  const categories = useCategories();
  const expenses = useExpenses();
  const currency = useCurrency();
  const [editing, setEditing] = useState<{ cat?: Category; key: number }>();
  const counts = new Map<string, number>();
  for (const e of expenses) counts.set(e.categoryId, (counts.get(e.categoryId) ?? 0) + 1);

  return (
    <Section id="categories" title="Categories" description="Group your expenses the way that makes sense to you.">
      <ul className="divide-y divide-line rounded-xl border border-line">
        {categories.map((c) => (
          <li key={c.id} className="flex items-center gap-3 px-3 py-2.5">
            <CategoryIcon category={c} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-medium text-ink">{c.name}</div>
              <div className="text-xs text-ink-3">
                {plural(counts.get(c.id) ?? 0, 'expense')}
                {c.budget ? ` · Budget ${money(c.budget, currency)}` : ''}
              </div>
            </div>
            <IconButton label={`Edit ${c.name}`} onClick={() => setEditing({ cat: c, key: Date.now() })}>
              <Pencil className="h-4 w-4" />
            </IconButton>
          </li>
        ))}
      </ul>
      <Button className="mt-3" icon={<Plus className="h-4 w-4" />} onClick={() => setEditing({ key: Date.now() })}>
        Add category
      </Button>
      {editing && <CategoryEditor key={editing.key} cat={editing.cat} count={editing.cat ? (counts.get(editing.cat.id) ?? 0) : 0} onClose={() => setEditing(undefined)} />}
    </Section>
  );
}

const COLORS = Object.keys(COLOR_SWATCH) as ColorKey[];

function CategoryEditor({ cat, count, onClose }: { cat?: Category; count: number; onClose: () => void }) {
  const categories = useCategories();
  const currency = useCurrency();
  const [name, setName] = useState(cat?.name ?? '');
  const [icon, setIcon] = useState(cat?.icon ?? 'shapes');
  const [color, setColor] = useState<ColorKey>(cat?.color ?? 'blue');
  const [budget, setBudget] = useState(cat?.budget ? String(cat.budget) : '');
  const [moveTo, setMoveTo] = useState(categories.find((c) => c.id !== cat?.id)?.id ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string>();
  const nameId = useFieldId();

  const save = () => {
    const n = name.trim();
    if (!n) return setError('Enter a name.');
    if (categories.some((c) => c.id !== cat?.id && c.name.trim().toLowerCase() === n.toLowerCase())) return setError('That category already exists.');
    const b = budget.trim() ? evaluate(budget) : null;
    useStore.getState().saveCategory({ ...(cat ?? {}), name: n, icon, color, budget: b && b > 0 ? b : undefined });
    toast(cat ? 'Category saved' : 'Category added');
    onClose();
  };

  const remove = () => {
    if (!cat) return;
    useStore.getState().deleteCategory(cat.id, moveTo);
    toast('Category deleted');
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={cat ? 'Edit category' : 'New category'}
      footer={
        confirmDelete ? (
          <div className="flex gap-3">
            <Button block onClick={() => setConfirmDelete(false)}>
              Keep it
            </Button>
            <Button block variant="danger" onClick={remove}>
              Delete category
            </Button>
          </div>
        ) : (
          <div className="flex gap-3">
            {cat && categories.length > 1 && (
              <IconButton label="Delete category" onClick={() => setConfirmDelete(true)} className="h-11 w-11 border border-line text-bad hover:bg-bad-soft hover:text-bad">
                <Trash className="h-5 w-5" />
              </IconButton>
            )}
            <Button block onClick={onClose}>
              Cancel
            </Button>
            <Button block variant="primary" onClick={save}>
              Save
            </Button>
          </div>
        )
      }
    >
      {confirmDelete && cat ? (
        <div className="space-y-4 text-[15px]">
          <p className="text-ink-2">
            Delete <b className="text-ink">{cat.name}</b>?{count > 0 ? ` Its ${plural(count, 'expense')} will be moved to another category.` : ''}
          </p>
          {count > 0 && (
            <Field label="Move expenses to">
              <Select value={moveTo} onChange={(e) => setMoveTo(e.target.value)}>
                {categories
                  .filter((c) => c.id !== cat.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </Select>
            </Field>
          )}
        </div>
      ) : (
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="flex items-end gap-3">
            <CategoryIcon category={{ icon, color }} size="lg" />
            <Field label="Name" htmlFor={nameId} error={error} className="flex-1">
              <Input id={nameId} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Waterproofing" autoFocus={!cat} />
            </Field>
          </div>
          <Field label="Icon">
            <div className="grid grid-cols-6 gap-2 sm:grid-cols-9">
              {Object.entries(CATEGORY_ICONS).map(([key, Icon]) => (
                <button
                  key={key}
                  type="button"
                  aria-label={key}
                  aria-pressed={icon === key}
                  onClick={() => setIcon(key)}
                  className={`flex h-11 items-center justify-center rounded-xl border transition-colors ${icon === key ? 'border-brand bg-brand-soft text-brand-ink' : 'border-line text-ink-2 hover:bg-hover'}`}
                >
                  <Icon className="h-5 w-5" />
                </button>
              ))}
            </div>
          </Field>
          <Field label="Colour">
            <div className="flex flex-wrap gap-2.5">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={c}
                  aria-pressed={color === c}
                  onClick={() => setColor(c)}
                  className={`h-9 w-9 rounded-full ${COLOR_SWATCH[c]} ring-offset-2 ring-offset-surface transition-shadow ${color === c ? 'ring-2 ring-ink' : ''}`}
                />
              ))}
            </div>
          </Field>
          <Field label="Budget" optional>
            <AmountInput value={budget} onChange={setBudget} currency={currency} />
          </Field>
        </form>
      )}
    </Sheet>
  );
}

function RoomsSection() {
  const rooms = useRooms();
  const expenses = useExpenses();
  const [editing, setEditing] = useState<{ room?: Room; key: number }>();
  const [name, setName] = useState('');
  const counts = new Map<string, number>();
  for (const e of expenses) if (e.roomId) counts.set(e.roomId, (counts.get(e.roomId) ?? 0) + 1);

  useEffect(() => setName(editing?.room?.name ?? ''), [editing]);

  const save = () => {
    const n = name.trim();
    if (!n) return;
    useStore.getState().saveRoom({ ...(editing?.room ?? {}), name: n });
    setEditing(undefined);
  };

  const remove = async (r: Room) => {
    const c = counts.get(r.id) ?? 0;
    if (!(await confirm({ title: `Delete ${r.name}?`, message: c ? `${plural(c, 'expense')} will be kept, just without a room.` : undefined, confirmLabel: 'Delete', danger: true }))) return;
    useStore.getState().deleteRoom(r.id);
  };

  return (
    <Section id="rooms" title="Rooms & areas" description="Optional. Useful to see what each room cost.">
      <ul className="divide-y divide-line rounded-xl border border-line">
        {rooms.map((r) => (
          <li key={r.id} className="flex items-center gap-3 py-1.5 pl-3 pr-1.5">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-medium text-ink">{r.name}</div>
              <div className="text-xs text-ink-3">{plural(counts.get(r.id) ?? 0, 'expense')}</div>
            </div>
            <IconButton label={`Rename ${r.name}`} onClick={() => setEditing({ room: r, key: Date.now() })}>
              <Pencil className="h-4 w-4" />
            </IconButton>
            <IconButton label={`Delete ${r.name}`} onClick={() => void remove(r)} className="hover:text-bad">
              <Trash className="h-4 w-4" />
            </IconButton>
          </li>
        ))}
      </ul>
      <Button className="mt-3" icon={<Plus className="h-4 w-4" />} onClick={() => setEditing({ key: Date.now() })}>
        Add room / area
      </Button>
      {editing && (
        <Sheet
          open
          onClose={() => setEditing(undefined)}
          title={editing.room ? 'Rename room / area' : 'New room / area'}
          size="sm"
          footer={
            <div className="flex gap-3">
              <Button block onClick={() => setEditing(undefined)}>
                Cancel
              </Button>
              <Button block variant="primary" onClick={save} disabled={!name.trim()}>
                Save
              </Button>
            </div>
          }
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Pooja room, Terrace" autoFocus data-autofocus="" aria-label="Name" />
          </form>
        </Sheet>
      )}
    </Section>
  );
}

// ---- Install / danger -------------------------------------------------------------------

function InstallSection() {
  const { prompt, installed } = useInstall();
  return (
    <Section id="install" title="Install on phone or computer" description="Open it like a normal app, full screen, even without internet.">
      {installed ? (
        <p className="flex items-center gap-2 text-[15px] text-good">
          <CircleCheck className="h-5 w-5" /> Installed on this device.
        </p>
      ) : prompt ? (
        <Button variant="primary" icon={<Smartphone className="h-4 w-4" />} onClick={() => void installApp()}>
          Install app
        </Button>
      ) : isIOS() ? (
        <p className="text-[15px] text-ink-2">
          In Safari, tap <Share className="inline h-4 w-4 align-[-2px]" /> <b>Share</b>, then <b>Add to Home Screen</b>.
        </p>
      ) : (
        <p className="text-[15px] text-ink-2">
          In Chrome or Edge, open the browser menu (⋮) and choose <b>Install app</b> or <b>Add to Home screen</b>.
        </p>
      )}
    </Section>
  );
}

function DangerSection() {
  const connected = useSync((s) => s.connected);
  return (
    <Section title="Start over" description="Delete all expenses, vendors and budgets. Categories and rooms go back to the defaults.">
      <Button
        variant="ghost"
        className="border border-bad/40 text-bad hover:bg-bad-soft hover:text-bad"
        icon={<Trash className="h-4 w-4" />}
        onClick={async () => {
          const ok = await confirm({
            title: 'Delete all data?',
            message: (
              <>
                This removes every expense and vendor{connected ? <b> on all synced devices</b> : ''}. Download a backup first if you might need it.
              </>
            ),
            confirmLabel: 'Delete everything',
            danger: true,
          });
          if (!ok) return;
          useStore.getState().eraseAll();
          toast('All data deleted');
        }}
      >
        Delete all data
      </Button>
    </Section>
  );
}
