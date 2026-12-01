import { useEffect } from 'react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import { House, List, Settings, Plus, CloudCheck, CloudOff, RefreshCw } from 'lucide-react';
import { useSettings } from '../lib/hooks';
import { openNewExpense, useUI } from '../lib/ui';
import { useStore } from '../lib/store';
import { canEdit, useSync } from '../lib/sync';

export const ROLE_LABEL = { admin: 'Administrator', member: 'Member', viewer: 'Can view only' } as const;
import { Logo } from './Logo';

const TABS = [
  { to: '/', label: 'Home', Icon: House, end: true },
  { to: '/expenses', label: 'Expenses', Icon: List },
  { to: '/settings', label: 'Settings', Icon: Settings },
];

function useShortcuts(editable: boolean) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!editable) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      if (useUI.getState().editor) return;
      if (e.key === 'n' || e.key === 'a') {
        e.preventDefault();
        openNewExpense();
      }
      if (e.key === '/') {
        const search = document.querySelector<HTMLInputElement>('input[type="search"]');
        if (search) {
          e.preventDefault();
          search.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [editable]);
}

/** Small cloud status, only shown when logged in. */
function SyncStatus() {
  const { user, status } = useSync();
  if (!user) return null;
  const Icon = status === 'syncing' || status === 'checking' ? RefreshCw : status === 'idle' ? CloudCheck : CloudOff;
  const label = status === 'syncing' ? 'Saving' : status === 'idle' ? 'Saved' : status === 'offline' ? 'Offline' : 'Not saved yet';
  return (
    <Link to="/settings" className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[13px] font-medium text-ink-2 hover:bg-hover" title={label}>
      <Icon className={`h-4 w-4 ${status === 'idle' ? 'text-good' : ''} ${status === 'syncing' ? 'animate-spin' : ''}`} aria-hidden />
      {label}
    </Link>
  );
}

export function Layout() {
  const settings = useSettings();
  const { pathname } = useLocation();
  const saveError = useStore((s) => s.saveError);
  const user = useSync((s) => s.user);
  const editable = canEdit(user);
  useShortcuts(editable);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    document.title = settings.projectName;
  }, [settings.projectName]);

  return (
    <div className="min-h-dvh [overflow-x:clip] lg:flex">
      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-dvh w-72 shrink-0 flex-col border-r border-line bg-surface/70 px-4 py-6 backdrop-blur-xl lg:flex">
        <Link to="/" className="flex items-center gap-3 px-2">
          <Logo className="h-10 w-10" />
          <span className="min-w-0 truncate text-[17px] font-semibold text-ink">{settings.projectName}</span>
        </Link>
        {editable && (
          <button
            type="button"
            onClick={() => openNewExpense()}
            title="Add expense (N)"
            className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand text-[17px] font-semibold text-on-brand shadow-sm transition hover:bg-brand-strong active:scale-[0.98]"
          >
            <Plus className="h-5 w-5" strokeWidth={2.6} /> Add Expense
          </button>
        )}
        <nav className="mt-6 space-y-1" aria-label="Main">
          {TABS.map(({ to, label, Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex h-12 items-center gap-3 rounded-xl px-3 text-[17px] font-medium transition-colors ${
                  isActive ? 'bg-brand-soft text-brand-ink' : 'text-ink hover:bg-hover'
                }`
              }
            >
              <Icon className="h-5 w-5" aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-1 px-1">
          {user && (
            <Link to="/settings" className="flex items-center gap-3 rounded-xl p-2 hover:bg-hover">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-[15px] font-semibold text-brand-ink">{user.name.charAt(0).toUpperCase()}</span>
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-medium text-ink">{user.name}</span>
                <span className="block text-[13px] text-ink-2">{ROLE_LABEL[user.role]}</span>
              </span>
            </Link>
          )}
          <SyncStatus />
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {saveError && (
          <div className="no-print bg-bad-soft px-4 py-2.5 text-[15px] text-bad">
            This browser is not letting the app save (storage is full or blocked). Download a backup from Settings.
          </div>
        )}
        <div className="no-print pt-safe flex h-2 justify-end px-4 lg:hidden">
          <div className="mt-2">
            <SyncStatus />
          </div>
        </div>
        <main className="mx-auto w-full max-w-3xl px-4 pb-[calc(150px+env(safe-area-inset-bottom))] pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-12">
          <Outlet />
        </main>

        {/* Phone: big add button + tab bar */}
        {editable && !/^\/(settings|people)/.test(pathname) && <div className="no-print pointer-events-none fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 flex justify-center pb-3 lg:hidden">
          <button
            type="button"
            onClick={() => openNewExpense()}
            className="pointer-events-auto inline-flex h-14 items-center gap-2 rounded-full bg-brand pl-5 pr-6 text-[17px] font-semibold text-on-brand shadow-[0_8px_24px_rgba(0,113,227,0.35)] transition active:scale-[0.97]"
          >
            <Plus className="h-6 w-6" strokeWidth={2.6} /> Add Expense
          </button>
        </div>}
        <nav aria-label="Main" className="no-print pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/85 backdrop-blur-xl lg:hidden">
          <div className="mx-auto flex h-16 max-w-md items-stretch">
            {TABS.map(({ to, label, Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => `flex flex-1 flex-col items-center justify-center gap-0.5 text-[12px] font-medium ${isActive ? 'text-brand-ink' : 'text-ink-3'}`}
              >
                <Icon className="h-6 w-6" aria-hidden />
                {label}
              </NavLink>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}
