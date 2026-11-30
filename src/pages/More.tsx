import { Link } from 'react-router-dom';
import { Store, PiggyBank, Settings, Cloud, Download, Tag, MapPin, ChevronRight, Smartphone, FileSpreadsheet } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card } from '../components/ui/Card';
import { useCurrency, useExpenses, useSettings, useVendors } from '../lib/hooks';
import { totals } from '../lib/calc';
import { money, plural } from '../lib/format';
import { useSync } from '../lib/sync';

function Item({ to, icon, title, sub }: { to: string; icon: ReactNode; title: string; sub?: string }) {
  return (
    <li>
      <Link to={to} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-hover active:bg-hover">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium text-ink">{title}</span>
          {sub && <span className="block truncate text-sm text-ink-3">{sub}</span>}
        </span>
        <ChevronRight className="h-5 w-5 text-ink-3" />
      </Link>
    </li>
  );
}

export function More() {
  const settings = useSettings();
  const currency = useCurrency();
  const vendors = useVendors();
  const t = totals(useExpenses());
  const sync = useSync();
  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <ul className="divide-y divide-line">
          <Item to="/vendors" icon={<Store className="h-5 w-5" />} title="Vendors & people" sub={vendors.length ? `${plural(vendors.length, 'vendor')} · ${money(t.due, currency)} due` : 'Shops, contractors, workers'} />
          <Item to="/budget" icon={<PiggyBank className="h-5 w-5" />} title="Budget" sub={settings.budget ? `${money(t.total, currency)} of ${money(settings.budget, currency)} used` : 'Set a total and per-category budget'} />
        </ul>
      </Card>
      <Card className="overflow-hidden">
        <ul className="divide-y divide-line">
          <Item to="/settings#sync" icon={<Cloud className="h-5 w-5" />} title="Sync across devices" sub={sync.connected ? 'Connected' : sync.available ? 'Not connected on this device' : 'Use on computer and phone'} />
          <Item to="/settings#backup" icon={<Download className="h-5 w-5" />} title="Backup & export" sub="Download a backup, Excel export" />
          <Item to="/settings#import" icon={<FileSpreadsheet className="h-5 w-5" />} title="Import from Excel" sub="Bring in an existing list" />
          <Item to="/settings#categories" icon={<Tag className="h-5 w-5" />} title="Categories" />
          <Item to="/settings#rooms" icon={<MapPin className="h-5 w-5" />} title="Rooms & areas" />
        </ul>
      </Card>
      <Card className="overflow-hidden">
        <ul className="divide-y divide-line">
          <Item to="/settings" icon={<Settings className="h-5 w-5" />} title="Settings" sub="Project name, currency, theme" />
          <Item to="/settings#install" icon={<Smartphone className="h-5 w-5" />} title="Install as an app" />
        </ul>
      </Card>
    </div>
  );
}
