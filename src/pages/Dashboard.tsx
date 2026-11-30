import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Plus, TriangleExclamationPoint, CircleCheck, Wallet, Clock, CalendarDays, ReceiptText, Store, Camera, Calculator, ChartColumn } from 'lucide-react';
import { useCategories, useCurrency, useExpenses, useLookups, useSettings } from '../lib/hooks';
import { dueOf, filterByRange, groupBy, monthlySeries, sortExpenses, totals } from '../lib/calc';
import { resolveRange } from '../lib/dates';
import { money, moneyCompact, monthLabel, percent, plural } from '../lib/format';
import { openNewExpense, openPayment } from '../lib/ui';
import { Card, CardHeader, EmptyState } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { CategoryIcon } from '../components/ui/Bits';
import { Meter, meterTone } from '../components/charts/Meter';
import { SegmentedBar } from '../components/charts/SegmentedBar';
import { BarList } from '../components/charts/BarList';
import { ColumnChart } from '../components/charts/ColumnChart';
import { ExpenseRow } from '../components/ExpenseList';

function Stat({ label, value, sub, icon, to }: { label: string; value: string; sub?: string; icon: React.ReactNode; to?: string }) {
  const body = (
    <>
      <div className="flex items-center gap-2 text-sm text-ink-3">
        {icon}
        {label}
      </div>
      <div className="mt-1 truncate text-xl font-semibold text-ink sm:text-2xl">{value}</div>
      {sub && <div className="truncate text-xs text-ink-3">{sub}</div>}
    </>
  );
  const cls = 'block rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]';
  return to ? (
    <Link to={to} className={`${cls} transition-colors hover:bg-hover`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function Dashboard() {
  const expenses = useExpenses();
  const settings = useSettings();
  const currency = useCurrency();
  const categories = useCategories();
  const look = useLookups();

  const stats = useMemo(() => {
    const t = totals(expenses);
    const month = totals(filterByRange(expenses, resolveRange({ preset: 'this-month' })));
    const lastMonth = totals(filterByRange(expenses, resolveRange({ preset: 'last-month' })));
    const byCat = groupBy(expenses, (e) => e.categoryId);
    const monthly = monthlySeries(expenses, { maxMonths: 6 });
    const dues = groupBy(
      expenses.filter((e) => dueOf(e) > 0),
      (e) => e.vendorId ?? '',
    ).sort((a, b) => b.due - a.due);
    const recent = sortExpenses(expenses, 'newest').slice(0, 6);
    return { t, month, lastMonth, byCat, monthly, dues, recent };
  }, [expenses]);

  if (expenses.length === 0) return <Welcome />;

  const { t, month, lastMonth, byCat, monthly, dues, recent } = stats;
  const budget = settings.budget ?? 0;
  const tone = meterTone(t.total, budget);
  const left = budget - t.total;
  const overCats = categories.filter((c) => c.budget && (byCat.find((g) => g.key === c.id)?.total ?? 0) > c.budget);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="hidden items-end justify-between gap-4 lg:flex">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-ink">{settings.projectName}</h1>
          <p className="text-[15px] text-ink-3">Overview of all spending so far</p>
        </div>
      </div>

      <Card className="p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr] lg:gap-10">
          <div>
            <div className="text-sm font-medium text-ink-3">Total spent</div>
            <div className="mt-1 text-[40px] font-semibold leading-none tracking-tight text-ink sm:text-5xl">{money(t.total, currency)}</div>
            {budget > 0 ? (
              <div className="mt-4 space-y-2">
                <Meter value={t.total} max={budget} label="Budget used" />
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
                  <span className="text-ink-2">
                    {percent(t.total / budget)} of {money(budget, currency)} budget
                  </span>
                  {tone === 'over' ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-bad">
                      <TriangleExclamationPoint className="h-4 w-4" /> {money(-left, currency)} over budget
                    </span>
                  ) : (
                    <span className={`inline-flex items-center gap-1 font-semibold ${tone === 'warn' ? 'text-warn' : 'text-good'}`}>
                      {tone === 'warn' ? <TriangleExclamationPoint className="h-4 w-4" /> : <CircleCheck className="h-4 w-4" />}
                      {money(left, currency)} left
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <Link to="/budget" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-ink hover:underline">
                <Plus className="h-4 w-4" /> Set a total budget to track what's left
              </Link>
            )}
          </div>
          <div className="space-y-3 lg:border-l lg:border-line lg:pl-10">
            <div className="text-sm font-medium text-ink-3">Payments</div>
            <SegmentedBar
              label={`Paid ${money(t.paid, currency)}, due ${money(t.due, currency)}`}
              parts={[
                { label: 'Paid', value: t.paid, className: 'bg-series-1' },
                { label: 'Due', value: t.due, className: 'bg-series-2' },
              ]}
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-sm text-ink-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-series-1" aria-hidden /> Paid
                </div>
                <div className="text-lg font-semibold text-ink">{money(t.paid, currency)}</div>
              </div>
              <Link to="/expenses?status=due" className="-m-1 rounded-xl p-1 hover:bg-hover">
                <div className="flex items-center gap-1.5 text-sm text-ink-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-series-2" aria-hidden /> Balance due
                </div>
                <div className="text-lg font-semibold text-ink">{money(t.due, currency)}</div>
              </Link>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 [&>*]:min-w-0">
        <Stat
          label="This month"
          value={money(month.total, currency)}
          sub={lastMonth.total > 0 ? `Last month ${moneyCompact(lastMonth.total, currency)}` : plural(month.count, 'expense')}
          icon={<CalendarDays className="h-4 w-4" />}
          to="/expenses?range=this-month"
        />
        <Stat label="Paid so far" value={money(t.paid, currency)} sub={`${percent(t.total ? t.paid / t.total : 0)} of total`} icon={<Wallet className="h-4 w-4" />} />
        <Stat label="Balance due" value={money(t.due, currency)} sub={dues.length ? (dues.some((g) => g.key) ? `to ${plural(dues.filter((g) => g.key).length, 'vendor')}` : plural(dues.reduce((s, g) => s + g.count, 0), 'bill')) : 'All settled'} icon={<Clock className="h-4 w-4" />} to="/expenses?status=due" />
        <Stat label="Expenses" value={String(t.count)} sub={`Avg ${moneyCompact(t.total / Math.max(1, t.count), currency)} each`} icon={<ReceiptText className="h-4 w-4" />} to="/expenses" />
      </div>

      {overCats.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-bad/30 bg-bad-soft px-4 py-3 text-[15px] text-bad">
          <TriangleExclamationPoint className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <b>Over budget:</b> {overCats.map((c) => c.name).join(', ')}.{' '}
            <Link to="/budget" className="font-semibold underline">
              See budget
            </Link>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Spending by category" subtitle="All time" link={{ to: '/reports', label: 'Reports' }} />
          <div className="px-4 pb-3 pt-2 sm:px-5">
            <BarList
              total={t.total}
              items={byCat.slice(0, 6).map((g) => {
                const c = look.category.get(g.key);
                return {
                  key: g.key,
                  label: c?.name ?? 'Uncategorised',
                  value: g.total,
                  valueLabel: money(g.total, currency),
                  icon: <CategoryIcon category={c} size="sm" />,
                  to: `/expenses?cat=${g.key}`,
                };
              })}
            />
          </div>
        </Card>

        <Card>
          <CardHeader title="Monthly spending" subtitle={monthly.length > 1 ? `Last ${monthly.length} months` : 'This month'} link={{ to: '/reports?view=month', label: 'Details' }} />
          <div className="px-3 pb-4 pt-3 sm:px-5">
            <ColumnChart
              ariaLabel="Monthly spending"
              data={monthly.map((m) => ({
                key: m.key,
                label: monthLabel(m.key, true),
                title: monthLabel(m.key),
                value: m.total,
                detail: plural(m.count, 'expense'),
              }))}
              format={(v) => money(v, currency)}
              formatAxis={(v) => moneyCompact(v, currency)}
            />
          </div>
          {monthly.length > 1 && (
            <div className="grid grid-cols-2 border-t border-line text-sm">
              <div className="px-4 py-3 sm:px-5">
                <div className="text-ink-3">Average per month</div>
                <div className="text-base font-semibold text-ink">{money(Math.round(monthly.reduce((s, m) => s + m.total, 0) / monthly.length), currency)}</div>
              </div>
              <div className="border-l border-line px-4 py-3 sm:px-5">
                <div className="text-ink-3">Highest month</div>
                <div className="text-base font-semibold text-ink">
                  {(() => {
                    const top = [...monthly].sort((x, y) => y.total - x.total)[0];
                    return `${monthLabel(top.key, true)} · ${moneyCompact(top.total, currency)}`;
                  })()}
                </div>
              </div>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Recent expenses" link={{ to: '/expenses', label: 'See all' }} />
          <ul className="mt-2 divide-y divide-line border-t border-line">
            {recent.map((e) => (
              <li key={e.id}>
                <ExpenseRow e={e} showDate />
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title="Balance to pay" subtitle={t.due > 0 ? `${money(t.due, currency)} in total` : undefined} link={dues.length ? { to: '/expenses?status=due', label: 'See bills' } : undefined} />
          {dues.length === 0 ? (
            <EmptyState icon={<CircleCheck className="h-6 w-6" />} title="Nothing pending" message="Every expense is fully paid." />
          ) : (
            <ul className="mt-2 divide-y divide-line border-t border-line">
              {dues.slice(0, 6).map((g) => {
                const v = g.key ? look.vendor.get(g.key) : undefined;
                return (
                  <li key={g.key || 'none'} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sunken text-ink-2">
                      <Store className="h-5 w-5" />
                    </span>
                    <Link to={v ? `/vendors/${v.id}` : '/expenses?status=due&vendor=none'} className="min-w-0 flex-1 hover:underline">
                      <div className="truncate text-[15px] font-medium text-ink">{v?.name ?? 'No vendor set'}</div>
                      <div className="text-sm text-ink-3">{plural(g.count, 'bill')}</div>
                    </Link>
                    <div className="tnum text-right text-[15px] font-semibold text-ink">{money(g.due, currency)}</div>
                    {v && (
                      <Button size="sm" variant="soft" onClick={() => openPayment({ vendorId: v.id })}>
                        Pay
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function Welcome() {
  const settings = useSettings();
  const tips = [
    { Icon: Calculator, title: 'Type or calculate', text: 'Enter amounts like 20 × 380 + 150. The calculator works it out.' },
    { Icon: Camera, title: 'Keep the bills', text: 'Snap a photo of each bill so nothing gets lost.' },
    { Icon: Clock, title: 'Know what you owe', text: 'Mark bills as part paid or not paid and see every balance due.' },
    { Icon: ChartColumn, title: 'See where it goes', text: 'Budgets, reports by room, category and vendor, and Excel export.' },
  ];
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card className="overflow-hidden">
        <div className="bg-gradient-to-br from-brand to-[#0f4a96] px-5 py-8 text-white sm:px-8 sm:py-10">
          <p className="text-sm font-medium text-white/80">{settings.projectName}</p>
          <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Start tracking your expenses</h1>
          <p className="mt-2 max-w-lg text-[15px] text-white/85">
            Add every bill and payment as it happens. Totals, budgets and dues update on their own.
          </p>
          <Button size="lg" className="mt-6 bg-white !text-[#0f4a96] hover:bg-white/90" icon={<Plus className="h-5 w-5" />} onClick={() => openNewExpense()}>
            Add first expense
          </Button>
        </div>
        <div className="grid gap-px bg-line sm:grid-cols-2">
          {tips.map(({ Icon, title, text }) => (
            <div key={title} className="flex gap-3 bg-surface p-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <div className="font-semibold text-ink">{title}</div>
                <p className="text-sm text-ink-3">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>
      <p className="text-center text-sm text-ink-3">
        Already have a list in Excel? <Link to="/settings#import" className="font-medium text-brand-ink hover:underline">Import it</Link>.
        {' '}Using another device? <Link to="/settings#sync" className="font-medium text-brand-ink hover:underline">Connect sync</Link>.
      </p>
    </div>
  );
}
