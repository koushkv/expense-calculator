import { useState } from 'react';
import { KeyRound, RefreshCw } from 'lucide-react';
import { useStore } from '../lib/store';
import { setPrefs } from '../lib/prefs';
import { CURRENCIES } from '../lib/format';
import { evaluate } from '../lib/expr';
import { connect, useSync } from '../lib/sync';
import { Button } from './ui/Button';
import { Field, Input, Select, useFieldId } from './ui/Field';
import { AmountInput } from './AmountInput';
import { Logo } from './Logo';

/** First launch: name the project, set a budget and currency (or connect to existing synced data). */
export function Onboarding() {
  const settings = useStore((s) => s.data.settings);
  const available = useSync((s) => s.available);
  const [mode, setMode] = useState<'new' | 'connect'>('new');
  const [name, setName] = useState(settings.projectName);
  const [currency, setCurrency] = useState(settings.currency);
  const [budget, setBudget] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const ids = { name: useFieldId(), cur: useFieldId(), budget: useFieldId(), code: useFieldId() };

  const start = () => {
    const b = budget.trim() ? evaluate(budget) : null;
    if (budget.trim() && (b === null || b < 0)) return setError('Enter the budget as a number, or leave it empty.');
    useStore.getState().updateSettings({ projectName: name.trim() || 'Home Renovation', currency, budget: b && b > 0 ? b : undefined });
    setPrefs({ onboarded: true });
  };

  const doConnect = async () => {
    setBusy(true);
    setError(undefined);
    const r = await connect(code);
    setBusy(false);
    if (r.ok) setPrefs({ onboarded: true });
    else setError(r.error);
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-page px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo className="h-14 w-14" />
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-ink">Expense Calculator</h1>
          <p className="mt-1 text-[15px] text-ink-3">Keep every renovation bill, payment and budget in one place.</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
          {mode === 'new' ? (
            <form
              className="space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                start();
              }}
            >
              <Field label="Project name" htmlFor={ids.name}>
                <Input id={ids.name} value={name} onChange={(e) => setName(e.target.value)} placeholder="Home Renovation" />
              </Field>
              <Field label="Total budget" htmlFor={ids.budget} optional hint="You can change this any time." error={error}>
                <AmountInput id={ids.budget} value={budget} onChange={setBudget} currency={currency} />
              </Field>
              <Field label="Currency" htmlFor={ids.cur}>
                <Select id={ids.cur} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Button type="submit" variant="primary" size="lg" block>
                Start
              </Button>
            </form>
          ) : (
            <form
              className="space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                void doConnect();
              }}
            >
              <p className="text-[15px] text-ink-2">Enter the passcode to load the data you already have on your other device.</p>
              <Field label="Passcode" htmlFor={ids.code} error={error}>
                <Input id={ids.code} type="password" autoComplete="current-password" value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
              </Field>
              <Button type="submit" variant="primary" size="lg" block disabled={busy || !code.trim()} icon={busy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}>
                Connect
              </Button>
            </form>
          )}
        </div>
        {available && (
          <p className="mt-4 text-center text-[15px] text-ink-3">
            {mode === 'new' ? 'Already using this on another device?' : 'Starting fresh instead?'}{' '}
            <button
              type="button"
              className="font-medium text-brand-ink hover:underline"
              onClick={() => {
                setError(undefined);
                setMode(mode === 'new' ? 'connect' : 'new');
              }}
            >
              {mode === 'new' ? 'Connect with passcode' : 'Set up a new project'}
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
