import { useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useStore } from '../lib/store';
import { setPrefs } from '../lib/prefs';
import { CURRENCIES } from '../lib/format';
import { evaluate } from '../lib/expr';
import { useDebounced } from '../lib/hooks';
import { templateFor } from '../lib/templates';
import { Button } from './ui/Button';
import { Field, Input, Select, useFieldId } from './ui/Field';
import { CategoryIcon } from './ui/CategoryIcon';
import { AmountInput } from './AmountInput';
import { Logo } from './Logo';

/** First launch of a project: name (which picks a matching set of categories), budget, currency. */
export function Onboarding() {
  const settings = useStore((s) => s.data.settings);
  const [name, setName] = useState(settings.projectName === 'Home Renovation' ? '' : settings.projectName);
  const [currency, setCurrency] = useState(settings.currency);
  const [budget, setBudget] = useState('');
  const [error, setError] = useState<string>();
  const ids = { name: useFieldId(), cur: useFieldId(), budget: useFieldId() };
  const debouncedName = useDebounced(name, 250);
  const template = useMemo(() => templateFor(debouncedName), [debouncedName]);

  const start = () => {
    const b = budget.trim() ? evaluate(budget) : null;
    if (budget.trim() && (b === null || b < 0)) return setError('Enter the budget as a number, or leave it empty.');
    const store = useStore.getState();
    store.applyTemplate(templateFor(name));
    store.updateSettings({ projectName: name.trim() || 'Home Renovation', currency, budget: b && b > 0 ? b : undefined });
    setPrefs({ onboarded: true });
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-page px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo className="h-20 w-20 drop-shadow-sm" />
          <h1 className="mt-5 text-[30px] font-bold leading-tight tracking-tight text-ink">What are you tracking?</h1>
          <p className="mt-2 text-[17px] text-ink-2">Name your project and the app will suggest the right categories.</p>
        </div>
        <form
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            start();
          }}
        >
          <Field label="Project name" htmlFor={ids.name}>
            <Input
              id={ids.name}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Home Renovation, Wedding, Goa Trip"
              className="bg-surface"
              autoFocus
            />
          </Field>

          <div className="rounded-[20px] bg-surface p-4">
            <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
              <Sparkles className="h-4 w-4 text-brand-ink" /> Categories for {template.label}
            </p>
            <div className="mt-3 flex flex-wrap gap-2" aria-live="polite">
              {template.categories.map((c) => (
                <span key={c.id} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-fill pl-1 pr-3 text-[15px] text-ink">
                  <span className="[&>span]:h-7 [&>span]:w-7 [&>span]:rounded-full">
                    <CategoryIcon category={c} size="sm" />
                  </span>
                  {c.name}
                </span>
              ))}
            </div>
            <p className="mt-3 text-[13px] text-ink-2">You can add, rename or remove categories any time.</p>
          </div>

          <Field label="Total budget" htmlFor={ids.budget} hint="Optional. You can change it any time." error={error}>
            <div className="[&_div.bg-fill]:bg-surface">
              <AmountInput id={ids.budget} variant="field" value={budget} onChange={setBudget} currency={currency} label="Total budget" />
            </div>
          </Field>
          <Field label="Currency" htmlFor={ids.cur}>
            <Select id={ids.cur} value={currency} onChange={(e) => setCurrency(e.target.value)} className="bg-surface">
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit" variant="primary" size="lg" block>
            Get Started
          </Button>
        </form>
      </div>
    </div>
  );
}
