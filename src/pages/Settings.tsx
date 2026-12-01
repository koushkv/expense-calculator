import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

import {
  Pencil, Wallet, Coins, Plus, Share2, Printer, FileSpreadsheet, Download, Upload, FileUp, Smartphone, Trash, RefreshCw, KeyRound, Share, Users, LogOut, Sparkles, Cloud, ExternalLink,
  type LucideIcon,
} from 'lucide-react';
import { useCategories, useCurrency, useExpenses, useSettings } from '../lib/hooks';
import { useStore } from '../lib/store';
import { setPrefs, usePrefs, type ThemePref } from '../lib/prefs';
import { CURRENCIES, money, plural, timeAgo } from '../lib/format';
import { CATEGORY_COLORS, CATEGORY_ICONS, categoryColor } from '../lib/icons';
import { admin, canEdit, changePassword, checkAvailability, logout, syncNow, useSync } from '../lib/sync';
import { templateFor } from '../lib/templates';
import { ROLE_LABEL } from '../components/Layout';
import { createBackup, readBackup } from '../lib/backup';
import { csvTemplate, defaultDateOrder, downloadFile, expensesToCsv, importExpensesCsv, safeFileName, type CsvImportResult, type DateOrder } from '../lib/csv';
import { summaryText } from '../lib/summary';
import { installApp, isIOS, useInstall } from '../lib/install';
import { today } from '../lib/dates';
import { groupBy } from '../lib/calc';
import type { AppData, Category, ColorKey } from '../lib/types';
import { Group, PageTitle, Row } from '../components/ui/List';
import { Button } from '../components/ui/Button';
import { Field, Input, PasswordInput, Segmented, Select, useFieldId } from '../components/ui/Field';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { Sheet } from '../components/ui/Sheet';
import { BudgetSheet } from '../components/BudgetSheet';
import { confirm } from '../components/ui/Confirm';
import { toast } from '../components/ui/Toast';

/** iOS-Settings style icon: white glyph on a coloured rounded square. */
function SIcon({ icon: Icon, color }: { icon: LucideIcon; color: string }) {
  return (
    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white" style={{ background: color }} aria-hidden>
      <Icon className="h-[18px] w-[18px]" />
    </span>
  );
}

type SheetKind = 'name' | 'budget' | 'local' | 'password' | 'install' | 'restore' | 'csv' | { cat?: Category };

export function Settings() {
  const { hash } = useLocation();
  const settings = useSettings();
  const currency = useCurrency();
  const categories = useCategories();
  const expenses = useExpenses();
  const theme = usePrefs((s) => s.theme);
  const sync = useSync();
  const user = sync.user;
  const editable = canEdit(user);
  const isAdmin = !user || user.role === 'admin';
  const installed = useInstall((s) => s.installed);
  const [pendingCount, setPendingCount] = useState(0);
  const template = templateFor(settings.projectName);
  const suggestions = template.categories.filter((t) => !categories.some((c) => c.id === t.id || c.name.trim().toLowerCase() === t.name.toLowerCase()));

  useEffect(() => {
    if (user?.role !== 'admin') return;
    admin
      .list()
      .then((r) => setPendingCount(r.users.filter((u) => u.status === 'pending').length))
      .catch(() => undefined);
  }, [user?.role]);
  const [sheet, setSheet] = useState<SheetKind>();
  const [restore, setRestore] = useState<{ data: AppData; photos: number }>();
  const [csv, setCsv] = useState<{ text: string; order: DateOrder; result: CsvImportResult }>();
  const backupInput = useRef<HTMLInputElement>(null);
  const csvInput = useRef<HTMLInputElement>(null);
  const curId = useFieldId();

  useEffect(() => {
    if (hash === '#import') setTimeout(() => csvInput.current?.click(), 0);
  }, [hash]);

  const spent = new Map(groupBy(expenses, (e) => e.categoryId).map((g) => [g.key, g]));
  const fileName = safeFileName(settings.projectName);

  const share = async () => {
    const text = summaryText(expenses, useStore.getState().data);
    if (navigator.share) {
      try {
        await navigator.share({ title: settings.projectName, text });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast('Summary copied – paste it into WhatsApp or a message.', { tone: 'info' });
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    }
  };

  const downloadBackup = async () => {
    try {
      const b = await createBackup(useStore.getState().data);
      downloadFile(`${fileName}-backup-${today()}.json`, JSON.stringify(b), 'application/json');
      toast('Backup downloaded');
    } catch {
      toast('Could not create the backup.', { tone: 'error' });
    }
  };

  const onBackupFile = async (f?: File) => {
    if (!f) return;
    try {
      setRestore(await readBackup(await f.text()));
      setSheet('restore');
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
    setSheet('csv');
    if (csvInput.current) csvInput.current.value = '';
  };

  const saveState = sync.status === 'syncing' ? 'Saving…' : sync.status === 'idle' ? 'All saved' : sync.status === 'offline' ? 'Offline – will save later' : 'Not saved yet';

  const doLogout = async () => {
    if (!(await confirm({ title: 'Log out?', message: 'The expenses stay safe in the family account. Log in again to see them.', confirmLabel: 'Log Out' }))) return;
    const r = await logout();
    if (r.ok) return;
    const force = await confirm({
      title: 'Some changes are not saved yet',
      message: 'This device could not reach the account (no internet?). If you log out now, the latest changes made on this device will be lost.',
      confirmLabel: 'Log Out Anyway',
      cancelLabel: 'Stay Logged In',
      danger: true,
    });
    if (force) await logout(true);
  };

  return (
    <div className="space-y-8">
      <PageTitle title="Settings" />

      {user ? (
        <Group title="Account">
          <Row
            icon={<span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-[17px] font-semibold text-brand-ink">{user.name.charAt(0).toUpperCase()}</span>}
            title={user.name}
            subtitle={`@${user.username} · ${ROLE_LABEL[user.role]}`}
            chevron={false}
          />
          <Row
            icon={<SIcon icon={sync.status === 'syncing' ? RefreshCw : Cloud} color={sync.status === 'idle' || sync.status === 'syncing' ? '#32ade6' : '#ff9500'} />}
            title="Shared with the family"
            subtitle={sync.lastSyncAt ? `${saveState} · ${timeAgo(sync.lastSyncAt)}` : saveState}
            value={<span className="text-[15px] text-brand-ink">Refresh</span>}
            onClick={() => void syncNow()}
            chevron={false}
          />
          {user.role === 'admin' && (
            <Row
              icon={<SIcon icon={Users} color="#5856d6" />}
              title="People & access"
              subtitle="Who can log in, and what they can do"
              value={pendingCount ? <span className="rounded-full bg-bad px-2 py-0.5 text-[13px] font-semibold text-white">{pendingCount} new</span> : undefined}
              to="/people"
            />
          )}
          <Row icon={<SIcon icon={KeyRound} color="#8e8e93" />} title="Change password" onClick={() => setSheet('password')} />
          <Row icon={<SIcon icon={LogOut} color="#ff3b30" />} title="Log Out" danger onClick={() => void doLogout()} />
        </Group>
      ) : (
        <Group title="Family account">
          <Row icon={<SIcon icon={Users} color="#5856d6" />} title="Share with the family" subtitle="Off · Tap to see how to switch it on" onClick={() => setSheet('local')} />
        </Group>
      )}

      <Group title="Project">
        <Row icon={<SIcon icon={Pencil} color="#007aff" />} title="Name" value={<span className="block max-w-[11rem] truncate">{settings.projectName}</span>} onClick={editable ? () => setSheet('name') : undefined} />
        <Row icon={<SIcon icon={Wallet} color="#34c759" />} title="Total budget" value={settings.budget ? money(settings.budget, currency) : 'Not set'} onClick={editable ? () => setSheet('budget') : undefined} />
        <label htmlFor={curId} className="group/row flex w-full cursor-pointer items-center gap-3 pl-4 hover:bg-hover">
          <SIcon icon={Coins} color="#ff9500" />
          <span className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 py-2.5 pr-4">
            <span className="shrink-0 text-[17px] text-ink">Currency</span>
            <select
              id={curId}
              value={settings.currency}
              disabled={!editable}
              onChange={(e) => useStore.getState().updateSettings({ currency: e.target.value })}
              className="min-w-0 flex-1 cursor-pointer appearance-none truncate bg-transparent text-right text-[17px] text-ink-2 outline-none [text-align-last:right]"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </span>
        </label>
      </Group>

      <Group title="Categories" footer={editable ? 'Tap a category to rename it or change its icon. You can also add one while entering an expense.' : undefined}>
        {categories.map((c) => {
          const g = spent.get(c.id);
          return (
            <Row
              key={c.id}
              icon={<CategoryIcon category={c} size="sm" />}
              title={c.name}
              value={g ? <span className="tnum text-[15px]">{money(g.total, currency)}</span> : undefined}
              onClick={editable ? () => setSheet({ cat: c }) : undefined}
            />
          );
        })}
        {editable && suggestions.length > 0 && (
          <Row
            icon={<SIcon icon={Sparkles} color="#af52de" />}
            title={<span className="text-brand-ink">Add suggested categories</span>}
            subtitle={`For ${template.label}: ${suggestions.map((c) => c.name).join(', ')}`}
            onClick={() => {
              const n = useStore.getState().addCategories(suggestions);
              toast(`${plural(n, 'category', 'categories')} added`);
            }}
            chevron={false}
          />
        )}
        {editable && <Row icon={<SIcon icon={Plus} color="#8e8e93" />} title={<span className="text-brand-ink">Add Category</span>} onClick={() => setSheet({})} chevron={false} />}
      </Group>

      <Group title="Share & Export">
        <Row icon={<SIcon icon={Share2} color="#34c759" />} title="Share summary" subtitle="Send totals on WhatsApp or a message" onClick={() => void share()} />
        <Row icon={<SIcon icon={Printer} color="#5856d6" />} title="Print or save as PDF" subtitle="A clean report of every expense" to="/report" />
        <Row
          icon={<SIcon icon={FileSpreadsheet} color="#1a7f37" />}
          title="Download for Excel"
          subtitle={plural(expenses.length, 'expense')}
          onClick={() => downloadFile(`${fileName}-expenses.csv`, expensesToCsv(expenses, useStore.getState().data), 'text/csv;charset=utf-8')}
        />
      </Group>

      <Group title="Backup" footer={user ? 'Your expenses are saved in the family account. A backup file is an extra copy.' : 'Your data is saved on this device. Download a backup now and then to be safe.'}>
        <Row icon={<SIcon icon={Download} color="#007aff" />} title="Download backup" subtitle="Everything, including bill photos" onClick={() => void downloadBackup()} />
        {isAdmin && <Row icon={<SIcon icon={Upload} color="#007aff" />} title="Restore from backup" onClick={() => backupInput.current?.click()} />}
        {editable && <Row icon={<SIcon icon={FileUp} color="#1a7f37" />} title="Import from Excel" subtitle="A sheet saved as CSV with Date and Amount" onClick={() => csvInput.current?.click()} />}
      </Group>

      {!installed && (
        <Group>
          <Row icon={<SIcon icon={Smartphone} color="#ff2d55" />} title="Install as an app" subtitle="Open it from the home screen, like any app" onClick={() => setSheet('install')} />
        </Group>
      )}

      <Group title="Appearance">
        <div className="p-3">
          <Segmented<ThemePref>
            ariaLabel="Theme"
            value={theme}
            onChange={(t) => setPrefs({ theme: t })}
            options={[
              { value: 'system', label: 'Automatic' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
          />
        </div>
      </Group>

      {isAdmin && (
      <Group>
        <Row
          icon={<SIcon icon={Trash} color="#ff3b30" />}
          title="Delete All Data"
          danger
          onClick={async () => {
            const ok = await confirm({
              title: 'Delete all data?',
              message: <>Every expense will be removed{user ? <b> for everyone in the family account</b> : ''}. Download a backup first if you might need it.</>,
              confirmLabel: 'Delete Everything',
              danger: true,
            });
            if (!ok) return;
            useStore.getState().eraseAll();
            toast('All data deleted');
          }}
        />
      </Group>
      )}

      <p className="pb-2 text-center text-[13px] text-ink-3">Expense Calculator {__APP_VERSION__}</p>

      <input ref={backupInput} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onBackupFile(e.target.files?.[0])} />
      <input ref={csvInput} type="file" accept=".csv,text/csv,text/plain" className="hidden" onChange={(e) => void onCsvFile(e.target.files?.[0])} />

      {sheet === 'name' && <NameSheet onClose={() => setSheet(undefined)} />}
      {sheet === 'budget' && <BudgetSheet onClose={() => setSheet(undefined)} />}
      {sheet === 'local' && <LocalModeSheet onClose={() => setSheet(undefined)} />}
      {sheet === 'password' && <PasswordSheet onClose={() => setSheet(undefined)} />}
      {sheet === 'install' && <InstallSheet onClose={() => setSheet(undefined)} />}
      {sheet === 'restore' && restore && <RestoreSheet restore={restore} canReplace={isAdmin} onClose={() => setSheet(undefined)} />}
      {sheet === 'csv' && csv && <CsvSheet csv={csv} setCsv={setCsv} onClose={() => setSheet(undefined)} />}
      {typeof sheet === 'object' && <CategoryEditor cat={sheet.cat} count={sheet.cat ? (spent.get(sheet.cat.id)?.count ?? 0) : 0} onClose={() => setSheet(undefined)} />}
    </div>
  );
}

function SaveFooter({ label = 'Save', onClick, disabled }: { label?: string; onClick: () => void; disabled?: boolean }) {
  return (
    <Button variant="primary" size="lg" block onClick={onClick} disabled={disabled}>
      {label}
    </Button>
  );
}

function NameSheet({ onClose }: { onClose: () => void }) {
  const current = useSettings().projectName;
  const [name, setName] = useState(current);
  const save = () => {
    if (name.trim()) useStore.getState().updateSettings({ projectName: name.trim() });
    onClose();
  };
  return (
    <Sheet open onClose={onClose} size="sm" title="Project Name" footer={<SaveFooter onClick={save} disabled={!name.trim()} />}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus data-autofocus="" aria-label="Project name" className="bg-surface" />
      </form>
    </Sheet>
  );
}

// ---- Categories ---------------------------------------------------------------------------

function CategoryEditor({ cat, count, onClose }: { cat?: Category; count: number; onClose: () => void }) {
  const categories = useCategories();
  const [name, setName] = useState(cat?.name ?? '');
  const [icon, setIcon] = useState(cat?.icon ?? 'receipt');
  const [color, setColor] = useState<ColorKey>(cat?.color ?? 'blue');
  const [moveTo, setMoveTo] = useState(categories.find((c) => c.id !== cat?.id)?.id ?? '');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string>();
  const nameId = useFieldId();

  const save = () => {
    const n = name.trim();
    if (!n) return setError('Enter a name');
    if (categories.some((c) => c.id !== cat?.id && c.name.trim().toLowerCase() === n.toLowerCase())) return setError('That category already exists');
    useStore.getState().saveCategory({ ...(cat ?? {}), name: n, icon, color });
    toast(cat ? 'Category saved' : 'Category added');
    onClose();
  };

  if (deleting && cat) {
    return (
      <Sheet
        open
        onClose={() => setDeleting(false)}
        size="sm"
        title="Delete Category"
        footer={
          <Button
            variant="danger"
            size="lg"
            block
            onClick={() => {
              useStore.getState().deleteCategory(cat.id, moveTo);
              toast('Category deleted');
              onClose();
            }}
          >
            Delete {cat.name}
          </Button>
        }
      >
        <div className="space-y-4 text-[17px]">
          <p className="text-ink-2">{count > 0 ? `${plural(count, 'expense')} in ${cat.name} will be moved to:` : `${cat.name} has no expenses.`}</p>
          {count > 0 && (
            <Select value={moveTo} onChange={(e) => setMoveTo(e.target.value)} aria-label="Move expenses to" className="bg-surface">
              {categories
                .filter((c) => c.id !== cat.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </Select>
          )}
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet open onClose={onClose} title={cat ? 'Edit Category' : 'New Category'} footer={<SaveFooter onClick={save} />}>
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="flex flex-col items-center gap-3 pt-2">
          <CategoryIcon category={{ icon, color }} size="lg" />
        </div>
        <Field label="Name" htmlFor={nameId} error={error}>
          <Input id={nameId} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Waterproofing" autoFocus={!cat} className="bg-surface" />
        </Field>
        <Field label="Colour">
          <div className="flex flex-wrap gap-3 rounded-[20px] bg-surface p-4">
            {CATEGORY_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                className={`h-10 w-10 rounded-full ring-offset-2 ring-offset-surface transition-shadow ${color === c ? 'ring-[3px] ring-ink-3' : ''}`}
                style={{ background: categoryColor(c) }}
              />
            ))}
          </div>
        </Field>
        <Field label="Icon">
          <div className="grid grid-cols-6 gap-2 rounded-[20px] bg-surface p-3 sm:grid-cols-9">
            {Object.entries(CATEGORY_ICONS).map(([key, Icon]) => (
              <button
                key={key}
                type="button"
                aria-label={key}
                aria-pressed={icon === key}
                onClick={() => setIcon(key)}
                className={`flex h-12 items-center justify-center rounded-xl transition-colors ${icon === key ? 'bg-brand text-on-brand' : 'text-ink-2 hover:bg-hover'}`}
              >
                <Icon className="h-6 w-6" />
              </button>
            ))}
          </div>
        </Field>
        {cat && categories.length > 1 && (
          <Button variant="danger" size="lg" block onClick={() => setDeleting(true)}>
            Delete Category
          </Button>
        )}
      </form>
    </Sheet>
  );
}

// ---- Sync, install -----------------------------------------------------------------------

const SETUP_STEPS: { title: string; text: string }[] = [
  { title: 'Open Vercel', text: 'Sign in at vercel.com (a computer is easiest) and open this website’s project.' },
  { title: 'Add the free database', text: 'Tap the Storage tab → Create Database → Upstash for Redis → choose the Free plan → Create.' },
  { title: 'Connect it', text: 'When asked, connect it to this project. Keep the settings as they are.' },
  { title: 'Redeploy', text: 'Open Deployments, tap ⋯ next to the newest one, then Redeploy. Wait about a minute.' },
  { title: 'Come back here', text: 'Tap Check Again below. You’ll be asked to create the administrator account – that’s you.' },
];

/** Shown while family accounts are off: the exact steps, so nobody needs the README. */
function LocalModeSheet({ onClose }: { onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const check = async () => {
    setBusy(true);
    await checkAvailability();
    setBusy(false);
    if (useSync.getState().available) {
      toast('Family accounts are on. Create your administrator account.');
      onClose();
    } else toast('Not switched on yet. Check the steps and try again in a minute.', { tone: 'info' });
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title="Share with the Family"
      closeLabel="Done"
      footer={
        <Button variant="primary" size="lg" block onClick={() => void check()} disabled={busy} icon={busy ? <RefreshCw className="h-5 w-5 animate-spin" /> : undefined}>
          Check Again
        </Button>
      }
    >
      <div className="space-y-5">
        <p className="text-[17px] text-ink-2">
          So everyone can log in and see the same expenses, switch on family accounts once. It’s free and takes about 5 minutes. Expenses already on this device are kept.
        </p>
        <ol className="overflow-hidden rounded-[20px] bg-surface">
          {SETUP_STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-3 border-b border-line px-4 py-3.5 last:border-b-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-[15px] font-bold text-white">{i + 1}</span>
              <span>
                <span className="block text-[17px] font-semibold text-ink">{s.title}</span>
                <span className="block text-[15px] text-ink-2">{s.text}</span>
              </span>
            </li>
          ))}
        </ol>
        <a href="https://vercel.com/dashboard" target="_blank" rel="noreferrer" className="block">
          <Button size="lg" block icon={<ExternalLink className="h-5 w-5" />}>
            Open Vercel
          </Button>
        </a>
      </div>
    </Sheet>
  );
}

function PasswordSheet({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const ids = { cur: useFieldId(), next: useFieldId() };
  const save = async () => {
    setBusy(true);
    const r = await changePassword(current, next);
    setBusy(false);
    if (r.ok) {
      toast('Password changed. Other devices will need to log in again.');
      onClose();
    } else setError(r.error);
  };
  return (
    <Sheet
      open
      onClose={onClose}
      size="sm"
      title="Change Password"
      footer={
        <Button variant="primary" size="lg" block disabled={busy || !current || next.length < 8} onClick={() => void save()}>
          Change Password
        </Button>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Field label="Current password" htmlFor={ids.cur}>
          <PasswordInput id={ids.cur} value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" className="bg-surface" autoFocus />
        </Field>
        <Field label="New password" htmlFor={ids.next} hint="At least 8 characters." error={error}>
          <PasswordInput id={ids.next} value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" className="bg-surface" />
        </Field>
      </form>
    </Sheet>
  );
}

function InstallSheet({ onClose }: { onClose: () => void }) {
  const prompt = useInstall((s) => s.prompt);
  return (
    <Sheet open onClose={onClose} size="sm" title="Install as an App" closeLabel="Done">
      <div className="space-y-4 text-[17px] text-ink-2">
        <p>Put the app on the home screen so it opens full screen, like any other app, even without internet.</p>
        {prompt ? (
          <Button variant="primary" size="lg" block icon={<Smartphone className="h-5 w-5" />} onClick={() => void installApp().then(onClose)}>
            Install
          </Button>
        ) : isIOS() ? (
          <p className="rounded-[20px] bg-surface p-4">
            In Safari, tap <Share className="inline h-5 w-5 align-[-3px] text-brand-ink" /> <b className="text-ink">Share</b>, then <b className="text-ink">Add to Home Screen</b>.
          </p>
        ) : (
          <p className="rounded-[20px] bg-surface p-4">
            Open the browser menu <b className="text-ink">⋮</b> and choose <b className="text-ink">Install app</b> or <b className="text-ink">Add to Home screen</b>.
          </p>
        )}
      </div>
    </Sheet>
  );
}

// ---- Restore / import --------------------------------------------------------------------

function RestoreSheet({ restore, canReplace, onClose }: { restore: { data: AppData; photos: number }; canReplace: boolean; onClose: () => void }) {
  return (
    <Sheet
      open
      onClose={onClose}
      size="sm"
      title="Restore Backup"
      footer={
        <div className="flex flex-col gap-2">
          <Button
            variant="primary"
            size="lg"
            block
            onClick={() => {
              useStore.getState().importData(restore.data, 'merge');
              toast('Backup added to your data');
              onClose();
            }}
          >
            Add to My Data
          </Button>
          {canReplace && <Button
            variant="danger"
            size="lg"
            block
            onClick={async () => {
              if (!(await confirm({ title: 'Replace everything?', message: 'All current expenses will be replaced by the backup.', confirmLabel: 'Replace', danger: true }))) return;
              useStore.getState().importData(restore.data, 'replace');
              toast('Backup restored');
              onClose();
            }}
          >
            Replace My Data
          </Button>}
        </div>
      }
    >
      <div className="space-y-2 rounded-[20px] bg-surface p-5 text-[17px]">
        <p className="font-semibold text-ink">{restore.data.settings.projectName}</p>
        <p className="text-ink-2">
          {plural(restore.data.expenses.filter((e) => !e.deleted).length, 'expense')}
          {restore.photos ? `, ${plural(restore.photos, 'photo')}` : ''}
        </p>
      </div>
      <p className="mt-4 px-1 text-[15px] text-ink-2">“Add” keeps what you have and adds anything missing. “Replace” makes the app exactly like the backup.</p>
    </Sheet>
  );
}

function CsvSheet({
  csv,
  setCsv,
  onClose,
}: {
  csv: { text: string; order: DateOrder; result: CsvImportResult };
  setCsv: (v: { text: string; order: DateOrder; result: CsvImportResult }) => void;
  onClose: () => void;
}) {
  const currency = useCurrency();
  const r = csv.result;
  return (
    <Sheet
      open
      onClose={onClose}
      title="Import from Excel"
      footer={
        <Button
          variant="primary"
          size="lg"
          block
          disabled={!r.imported}
          onClick={() => {
            const cur = useStore.getState().data;
            useStore.getState().importData({ ...cur, ...r.data }, 'merge');
            toast(`${plural(r.imported, 'expense')} imported`);
            onClose();
          }}
        >
          Import {r.imported ? plural(r.imported, 'Expense') : ''}
        </Button>
      }
    >
      <div className="space-y-5 text-[17px]">
        {r.missingColumns.length ? (
          <div className="space-y-3">
            <p className="rounded-[20px] bg-bad-soft p-4 text-bad">
              The first row needs column names, including <b>Date</b> and <b>Amount</b>.
            </p>
            <Button block onClick={() => downloadFile('expense-import-template.csv', csvTemplate(), 'text/csv;charset=utf-8')}>
              Download an Example Sheet
            </Button>
          </div>
        ) : (
          <>
            <div className="rounded-[20px] bg-surface p-5 text-center">
              <p className="text-ink-2">{plural(r.imported, 'expense')} found</p>
              <p className="font-rounded text-[34px] font-bold text-ink">{money(r.data.expenses.reduce((s, e) => s + e.amount, 0), currency)}</p>
              {r.data.categories.length > 0 && <p className="text-[15px] text-ink-2">New categories: {r.data.categories.map((c) => c.name).join(', ')}</p>}
            </div>
            <Field label="Dates in the file are written as">
              <Segmented<DateOrder>
                value={csv.order}
                onChange={(order) => setCsv({ ...csv, order, result: importExpensesCsv(csv.text, useStore.getState().data, order) })}
                options={[
                  { value: 'dmy', label: 'Day/Month/Year' },
                  { value: 'mdy', label: 'Month/Day/Year' },
                ]}
              />
            </Field>
            {r.data.expenses.length > 0 && (
              <div className="overflow-hidden rounded-[20px] bg-surface">
                {r.data.expenses.slice(0, 5).map((e) => (
                  <div key={e.id} className="flex justify-between gap-3 border-b border-line px-4 py-3 text-[15px] last:border-b-0">
                    <span className="truncate">
                      <span className="tnum text-ink-2">{e.date}</span> · {e.title}
                    </span>
                    <span className="tnum shrink-0 font-semibold">{money(e.amount, currency)}</span>
                  </div>
                ))}
              </div>
            )}
            {r.skipped.length > 0 && (
              <p className="px-1 text-[15px] text-warn">
                {plural(r.skipped.length, 'row')} will be skipped (no date or amount): row {r.skipped.slice(0, 8).map((s) => s.line).join(', ')}
                {r.skipped.length > 8 ? '…' : ''}.
              </p>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}
