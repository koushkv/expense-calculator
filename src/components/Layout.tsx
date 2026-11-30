import { useEffect, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import { House, ReceiptText, ChartColumn, Store, PiggyBank, Settings, Ellipsis, Plus } from 'lucide-react';
import { useSettings } from '../lib/hooks';
import { openNewExpense, useUI } from '../lib/ui';
import { useStore } from '../lib/store';
import { SyncIndicator } from './SyncIndicator';
import { Button } from './ui/Button';
import { Logo } from './Logo';

const NAV = [
  { to: '/', label: 'Dashboard', Icon: House, end: true },
  { to: '/expenses', label: 'Expenses', Icon: ReceiptText },
  { to: '/vendors', label: 'Vendors', Icon: Store },
  { to: '/budget', label: 'Budget', Icon: PiggyBank },
  { to: '/reports', label: 'Reports', Icon: ChartColumn },
  { to: '/settings', label: 'Settings', Icon: Settings },
];

const TITLES: [RegExp, string][] = [
  [/^\/expenses/, 'Expenses'],
  [/^\/vendors/, 'Vendors'],
  [/^\/budget/, 'Budget'],
  [/^\/reports/, 'Reports'],
  [/^\/settings/, 'Settings'],
  [/^\/more/, 'More'],
];

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      const ui = useUI.getState();
      if (ui.editor || ui.detailId || ui.payment || ui.vendorEditor) return;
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
  }, []);
}

export function Layout() {
  const settings = useSettings();
  const { pathname } = useLocation();
  const saveError = useStore((s) => s.saveError);
  useShortcuts();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const title = TITLES.find(([re]) => re.test(pathname))?.[1] ?? settings.projectName;
  useEffect(() => {
    document.title = pathname === '/' ? `${settings.projectName} · Expenses` : `${title} · ${settings.projectName}`;
  }, [title, pathname, settings.projectName]);

  return (
    <div className="min-h-dvh [overflow-x:clip] lg:flex">
      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface lg:flex">
        <Link to="/" className="flex items-center gap-3 px-5 pb-4 pt-5">
          <Logo className="h-9 w-9" />
          <div className="min-w-0">
            <div className="truncate text-[15px] font-semibold leading-tight text-ink">{settings.projectName}</div>
            <div className="text-xs text-ink-3">Expense calculator</div>
          </div>
        </Link>
        <div className="px-4 pb-3">
          <Button variant="primary" block icon={<Plus className="h-5 w-5" />} onClick={() => openNewExpense()} title="Add expense (N)">
            Add expense
          </Button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2" aria-label="Main">
          {NAV.map(({ to, label, Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors ${
                  isActive ? 'bg-brand-soft text-brand-ink' : 'text-ink-2 hover:bg-hover hover:text-ink'
                }`
              }
            >
              <Icon className="h-5 w-5" aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-line px-3 py-3">
          <SyncIndicator withLabel />
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Phone / tablet top bar */}
        <header className="no-print pt-safe sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur lg:hidden">
          <div className="flex h-14 items-center gap-3 px-4">
            {pathname === '/' && <Logo className="h-8 w-8" />}
            <h1 className="min-w-0 flex-1 truncate text-lg font-semibold text-ink">{title}</h1>
            <SyncIndicator />
          </div>
        </header>

        {saveError && (
          <div className="no-print border-b border-line bg-bad-soft px-4 py-2 text-sm text-bad">
            This browser is not letting the app save data (storage is full or blocked). Download a backup from Settings.
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl px-4 pb-[calc(96px+env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pt-6 lg:px-8 lg:pb-12 lg:pt-8">
          <Outlet />
        </main>

        <BottomNav />
      </div>
    </div>
  );
}

function Tab({ to, label, icon, end }: { to: string; label: string; icon: ReactNode; end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${isActive ? 'text-brand-ink' : 'text-ink-3'}`
      }
    >
      {icon}
      {label}
    </NavLink>
  );
}

function BottomNav() {
  const { pathname } = useLocation();
  const moreActive = ['/vendors', '/budget', '/settings', '/more'].some((p) => pathname.startsWith(p));
  return (
    <nav aria-label="Main" className="no-print pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur lg:hidden">
      <div className="mx-auto flex h-16 max-w-xl items-stretch">
        <Tab to="/" end label="Home" icon={<House className="h-6 w-6" />} />
        <Tab to="/expenses" label="Expenses" icon={<ReceiptText className="h-6 w-6" />} />
        <div className="flex flex-1 items-center justify-center">
          <button
            type="button"
            onClick={() => openNewExpense()}
            aria-label="Add expense"
            className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-brand text-on-brand shadow-lg shadow-brand/30 ring-4 ring-surface transition-transform active:scale-95"
          >
            <Plus className="h-7 w-7" strokeWidth={2.4} />
          </button>
        </div>
        <Tab to="/reports" label="Reports" icon={<ChartColumn className="h-6 w-6" />} />
        <NavLink
          to="/more"
          className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${moreActive ? 'text-brand-ink' : 'text-ink-3'}`}
        >
          <Ellipsis className="h-6 w-6" />
          More
        </NavLink>
      </div>
    </nav>
  );
}
