import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, TriangleExclamationPoint, CircleCheck, Plus } from 'lucide-react';
import { useCategories, useCurrency, useExpenses, useSettings } from '../lib/hooks';
import { useStore } from '../lib/store';
import { groupBy, totals } from '../lib/calc';
import { evaluate } from '../lib/expr';
import { money, percent } from '../lib/format';
import type { Category } from '../lib/types';
import { Card, CardHeader, PageHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { CategoryIcon } from '../components/ui/Bits';
import { Meter, meterTone } from '../components/charts/Meter';
import { Sheet } from '../components/ui/Sheet';
import { Field } from '../components/ui/Field';
import { AmountInput } from '../components/AmountInput';
import { toast } from '../components/ui/Toast';

function ToneText({ spent, budget, currency }: { spent: number; budget: number; currency: string }) {
  const tone = meterTone(spent, budget);
  if (tone === 'none') return null;
  if (tone === 'over')
    return (
      <span className="inline-flex items-center gap-1 font-semibold text-bad">
        <TriangleExclamationPoint className="h-4 w-4" /> {money(spent - budget, currency)} over
      </span>
    );
  return (
    <span className={`inline-flex items-center gap-1 font-semibold ${tone === 'warn' ? 'text-warn' : 'text-good'}`}>
      {tone === 'warn' ? <TriangleExclamationPoint className="h-4 w-4" /> : <CircleCheck className="h-4 w-4" />}
      {money(budget - spent, currency)} left
    </span>
  );
}

export function Budget() {
  const settings = useSettings();
  const currency = useCurrency();
  const expenses = useExpenses();
  const categories = useCategories();
  const [editing, setEditing] = useState<{ kind: 'total' } | { kind: 'cat'; cat: Category }>();

  const t = totals(expenses);
  const spentBy = useMemo(() => new Map(groupBy(expenses, (e) => e.categoryId).map((g) => [g.key, g.total])), [expenses]);
  const budget = settings.budget ?? 0;
  const catBudgetSum = categories.reduce((s, c) => s + (c.budget ?? 0), 0);
  const rows = [...categories].sort((a, b) => {
    const ab = a.budget ? 1 : 0;
    const bb = b.budget ? 1 : 0;
    return bb - ab || (spentBy.get(b.id) ?? 0) - (spentBy.get(a.id) ?? 0) || a.name.localeCompare(b.name);
  });

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader title="Budget" subtitle="Plan how much to spend overall and on each category" />

      <Card className="p-4 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-ink-3">Total budget</div>
            <div className="mt-1 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{budget > 0 ? money(budget, currency) : 'Not set'}</div>
          </div>
          <Button size="sm" variant={budget > 0 ? 'secondary' : 'primary'} icon={budget > 0 ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />} onClick={() => setEditing({ kind: 'total' })}>
            {budget > 0 ? 'Change' : 'Set budget'}
          </Button>
        </div>
        {budget > 0 && (
          <div className="mt-5 space-y-2">
            <Meter value={t.total} max={budget} label="Total budget used" />
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-ink-2">
                Spent <b className="text-ink">{money(t.total, currency)}</b> ({percent(t.total / budget)})
              </span>
              <ToneText spent={t.total} budget={budget} currency={currency} />
            </div>
          </div>
        )}
        {catBudgetSum > 0 && (
          <p className="mt-4 rounded-xl bg-sunken px-3 py-2 text-sm text-ink-2">
            Category budgets add up to <b className="text-ink">{money(catBudgetSum, currency)}</b>
            {budget > 0 && (catBudgetSum > budget ? ` — ${money(catBudgetSum - budget, currency)} more than the total budget.` : ` of the ${money(budget, currency)} total.`)}
          </p>
        )}
      </Card>

      <Card>
        <CardHeader title="Budget by category" subtitle="Tap a category to set or change its budget" />
        <ul className="mt-2 divide-y divide-line border-t border-line">
          {rows.map((c) => {
            const spent = spentBy.get(c.id) ?? 0;
            return (
              <li key={c.id}>
                <button type="button" onClick={() => setEditing({ kind: 'cat', cat: c })} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-hover sm:px-5">
                  <CategoryIcon category={c} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-[15px] font-medium text-ink">{c.name}</span>
                      <span className="tnum shrink-0 text-[15px] font-semibold text-ink">{money(spent, currency)}</span>
                    </div>
                    {c.budget ? (
                      <div className="mt-2 space-y-1.5">
                        <Meter value={spent} max={c.budget} label={`${c.name} budget used`} />
                        <div className="flex justify-between gap-2 text-xs">
                          <span className="tnum text-ink-3">
                            {percent(spent / c.budget)} of {money(c.budget, currency)}
                          </span>
                          <span className="text-xs">
                            <ToneText spent={spent} budget={c.budget} currency={currency} />
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-0.5 text-sm text-brand-ink">Set budget</div>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="border-t border-line px-4 py-3 text-sm text-ink-3 sm:px-5">
          Need a different category? <Link to="/settings#categories" className="font-medium text-brand-ink hover:underline">Manage categories</Link>
        </div>
      </Card>

      {editing && <BudgetSheet key={editing.kind === 'cat' ? editing.cat.id : 'total'} target={editing} onClose={() => setEditing(undefined)} />}
    </div>
  );
}

function BudgetSheet({ target, onClose }: { target: { kind: 'total' } | { kind: 'cat'; cat: Category }; onClose: () => void }) {
  const currency = useCurrency();
  const settings = useSettings();
  const current = target.kind === 'total' ? settings.budget : target.cat.budget;
  const [text, setText] = useState(current ? String(current) : '');
  const [error, setError] = useState<string>();

  const save = () => {
    const v = text.trim() ? evaluate(text) : 0;
    if (v === null || v < 0) return setError('Enter a valid amount.');
    if (target.kind === 'total') useStore.getState().updateSettings({ budget: v || undefined });
    else useStore.getState().saveCategory({ ...target.cat, budget: v || undefined });
    toast(v ? 'Budget saved' : 'Budget removed');
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      size="sm"
      title={target.kind === 'total' ? 'Total budget' : `Budget for ${target.cat.name}`}
      subtitle="Leave empty to remove the budget"
      footer={
        <div className="flex gap-3">
          <Button block onClick={onClose}>
            Cancel
          </Button>
          <Button block variant="primary" onClick={save}>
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
        <Field error={error}>
          <AmountInput value={text} onChange={setText} currency={currency} large autoFocus />
        </Field>
      </form>
    </Sheet>
  );
}
