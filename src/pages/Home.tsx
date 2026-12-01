import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { TriangleExclamationPoint, Plus, ReceiptText, UserPlus, ChevronRight } from 'lucide-react';
import { useCurrency, useExpenses, useLookups, useSettings } from '../lib/hooks';
import { filterByMonth, groupBy, monthlyTotals, paymentSummary, sortNewest, totals } from '../lib/calc';
import { monthKey, today } from '../lib/dates';
import { dateLong, money, monthLabel, percent, plural } from '../lib/format';
import { StatusIcon } from '../components/ui/StatusIcon';
import { openNewExpense } from '../lib/ui';
import { admin, canEdit, useSync } from '../lib/sync';
import { Group, PageTitle, Empty, Row } from '../components/ui/List';
import { Button } from '../components/ui/Button';
import { Segmented } from '../components/ui/Field';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { BudgetRing, budgetTone } from '../components/charts/Ring';
import { BarList } from '../components/charts/BarList';
import { ExpenseRow } from '../components/ExpenseRow';
import { BudgetSheet } from '../components/BudgetSheet';

type View = 'category' | 'month';
const TOP = 6;

export function Home() {
  const expenses = useExpenses();
  const settings = useSettings();
  const currency = useCurrency();
  const look = useLookups();
  const [view, setView] = useState<View>('category');
  const [editBudget, setEditBudget] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const user = useSync((s) => s.user);
  const editable = canEdit(user);
  const nextStep = useAdminNextStep(user?.role === 'admin');

  const data = useMemo(() => {
    const thisMonth = totals(filterByMonth(expenses, monthKey(today())));
    return {
      t: totals(expenses),
      pay: paymentSummary(expenses),
      thisMonth,
      byCat: groupBy(expenses, (e) => e.categoryId),
      months: monthlyTotals(expenses).filter((m) => m.total > 0),
      recent: sortNewest(expenses).slice(0, 5),
    };
  }, [expenses]);

  const { t, pay, thisMonth, byCat, months, recent } = data;
  const budget = settings.budget ?? 0;
  const tone = budgetTone(t.total, budget);
  const remaining = budget - t.total;

  return (
    <div className="space-y-8">
      <PageTitle subtitle={dateLong(today())} title={settings.projectName} />

      {nextStep && (
        <Link to="/people" className="flex items-center gap-4 rounded-[20px] bg-brand p-4 text-white shadow-[0_8px_24px_rgba(0,113,227,0.25)] transition active:scale-[0.99] sm:p-5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/20">
            <UserPlus className="h-6 w-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-semibold">{nextStep.title}</span>
            <span className="block text-[15px] text-white/85">{nextStep.text}</span>
          </span>
          <ChevronRight className="h-6 w-6 shrink-0 text-white/80" />
        </Link>
      )}

      {/* The overall picture */}
      <section className="rounded-[20px] bg-surface p-5 sm:p-6" aria-label="Summary">
        {budget > 0 ? (
          <>
            <div className="flex flex-col items-center gap-6 sm:flex-row sm:gap-10">
              <BudgetRing spent={t.total} budget={budget} />
              <dl className="grid w-full grid-cols-2 gap-4 sm:grid-cols-1 sm:gap-5">
                <div>
                  <dt className="flex items-center gap-2 text-[17px] text-ink-2">
                    <span className="h-3 w-3 rounded-full bg-series" aria-hidden /> Spent
                  </dt>
                  <dd className="font-rounded mt-0.5 text-[28px] font-bold leading-tight tracking-tight text-ink sm:text-[34px]">{money(t.total, currency)}</dd>
                </div>
                <div>
                  <dt className={`flex items-center gap-2 text-[17px] ${tone === 'over' ? 'font-semibold text-bad' : 'text-ink-2'}`}>
                    {tone === 'over' ? <TriangleExclamationPoint className="h-4 w-4" aria-hidden /> : <span className="h-3 w-3 rounded-full bg-track ring-1 ring-inset ring-series/30" aria-hidden />}
                    {tone === 'over' ? 'Over budget' : 'Remaining'}
                  </dt>
                  <dd className={`font-rounded mt-0.5 text-[28px] font-bold leading-tight tracking-tight sm:text-[34px] ${tone === 'over' ? 'text-bad' : 'text-ink'}`}>
                    {money(Math.abs(remaining), currency)}
                  </dd>
                </div>
              </dl>
            </div>
            {tone === 'warn' && (
              <p className="mt-5 flex items-center gap-2 rounded-xl bg-[color-mix(in_srgb,var(--meter-warn)_14%,transparent)] px-3 py-2.5 text-[15px] font-medium text-warn">
                <TriangleExclamationPoint className="h-4 w-4 shrink-0" aria-hidden /> Only {percent(remaining / budget)} of the budget is left.
              </p>
            )}
            <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4 text-[17px]">
              <span className="text-ink-2">
                Budget <span className="font-semibold text-ink">{money(budget, currency)}</span>
              </span>
              {editable && (
                <button type="button" onClick={() => setEditBudget(true)} className="rounded-full px-3 py-1.5 font-medium text-brand-ink hover:bg-hover">
                  Change
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="text-center sm:text-left">
            <div className="text-[17px] text-ink-2">Total spent</div>
            <div className="font-rounded mt-1 text-[44px] font-bold leading-tight tracking-tight text-ink">{money(t.total, currency)}</div>
            {editable && (
              <>
                <p className="mt-3 text-[17px] text-ink-2">Set your total budget to see how much is remaining.</p>
                <Button className="mt-4" icon={<Plus className="h-5 w-5" />} onClick={() => setEditBudget(true)}>
                  Set Budget
                </Button>
              </>
            )}
          </div>
        )}
        {t.count > 0 && (
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4 text-[17px]">
            <span className="text-ink-2">Spent this month</span>
            <span className="tnum font-semibold text-ink">{money(thisMonth.total, currency)}</span>
          </div>
        )}
      </section>

      {t.count === 0 ? (
        <Group>
          <Empty
            icon={<ReceiptText className="h-7 w-7" />}
            title="No expenses yet"
            message={editable ? 'Every time you pay for something, add it here. The totals update on their own.' : 'Expenses added by the family will show up here.'}
            action={
              editable && (
                <Button variant="primary" size="lg" icon={<Plus className="h-5 w-5" />} onClick={() => openNewExpense()}>
                  Add First Expense
                </Button>
              )
            }
          />
        </Group>
      ) : (
        <>
          <Group title="Payments" footer={<>Paid so far <b className="tnum text-ink">{money(t.paid, currency)}</b></>}>
            <Row
              icon={<StatusIcon status="paid" />}
              title="Paid"
              subtitle={pay.paid.count ? plural(pay.paid.count, 'bill') : 'None yet'}
              value={<span className="tnum font-semibold text-ink">{money(pay.paid.total, currency)}</span>}
              to={pay.paid.count ? '/expenses?status=paid' : undefined}
            />
            <Row
              icon={<StatusIcon status="partial" />}
              title="Partly paid"
              subtitle={pay.partial.count ? `${plural(pay.partial.count, 'bill')} · ${money(pay.partial.paid, currency)} paid` : 'None'}
              value={
                pay.partial.count ? (
                  <span className="tnum text-right">
                    <span className="block font-semibold text-ink">{money(pay.partial.due, currency)}</span>
                    <span className="block text-[13px]">balance</span>
                  </span>
                ) : undefined
              }
              to={pay.partial.count ? '/expenses?status=partial' : undefined}
            />
            <Row
              icon={<StatusIcon status="unpaid" />}
              title="To be paid"
              subtitle={pay.toPay.count ? `Balance on ${plural(pay.toPay.count, 'bill')}` : 'Nothing to pay'}
              value={
                <span className="tnum text-right">
                  <span className={`block font-semibold ${pay.toPay.due > 0 ? 'text-bad' : 'text-ink'}`}>{money(pay.toPay.due, currency)}</span>
                  {pay.toPay.due > 0 && <span className="block text-[13px]">balance</span>}
                </span>
              }
              to={pay.toPay.count ? '/expenses?status=topay' : undefined}
            />
          </Group>

          <section>
            <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 px-1">
              <h2 className="text-[22px] font-bold tracking-tight text-ink">Where the money went</h2>
              <Segmented<View>
                ariaLabel="Show by"
                className="w-full sm:w-52"
                value={view}
                onChange={setView}
                options={[
                  { value: 'category', label: 'Category' },
                  { value: 'month', label: 'Month' },
                ]}
              />
            </div>
            <div className="overflow-hidden rounded-[20px] bg-surface">
            {view === 'category' ? (
              <BarList
                total={t.total}
                items={(showAll ? byCat : byCat.slice(0, TOP)).map((g) => {
                  const c = look.category.get(g.key);
                  return {
                    key: g.key,
                    label: c?.name ?? 'Other',
                    value: g.total,
                    valueLabel: money(g.total, currency),
                    icon: <CategoryIcon category={c} />,
                    to: `/expenses?cat=${g.key}`,
                  };
                })}
              />
            ) : (
              <BarList
                total={t.total}
                items={months.map((m) => ({
                  key: m.key,
                  label: monthLabel(m.key),
                  value: m.total,
                  valueLabel: money(m.total, currency),
                  to: `/expenses?month=${m.key}`,
                }))}
              />
            )}
            {view === 'category' && byCat.length > TOP && (
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="flex h-14 w-full items-center justify-center border-t border-line text-[17px] font-medium text-brand-ink hover:bg-hover"
              >
                {showAll ? 'Show Less' : `Show All ${byCat.length} Categories`}
              </button>
            )}
            </div>
          </section>

          <Group
            title="Recent"
            action={
              <Link to="/expenses" className="rounded-full px-3 py-1.5 text-[17px] font-medium text-brand-ink hover:bg-hover">
                See All
              </Link>
            }
          >
            {recent.map((e) => (
              <ExpenseRow key={e.id} e={e} />
            ))}
          </Group>
        </>
      )}

      {editBudget && <BudgetSheet onClose={() => setEditBudget(false)} />}
    </div>
  );
}

/** For the administrator: nudge to add the family, or to review people asking to join. */
function useAdminNextStep(isAdmin: boolean) {
  const [step, setStep] = useState<{ title: string; text: string }>();
  useEffect(() => {
    if (!isAdmin) return setStep(undefined);
    let alive = true;
    admin
      .list()
      .then((r) => {
        if (!alive) return;
        const pending = r.users.filter((u) => u.status === 'pending').length;
        if (pending) setStep({ title: `${pending} ${pending === 1 ? 'person is' : 'people are'} asking to join`, text: 'Tap to approve or decline.' });
        else if (r.users.length <= 1) setStep({ title: 'Add your family', text: 'Give them a login so they can see and add expenses too.' });
        else setStep(undefined);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [isAdmin]);
  return step;
}
