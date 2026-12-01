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

/** First launch: name, budget, currency. Or connect to data already on another device. */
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
    <div className="flex min-h-dvh items-center justify-center bg-page px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo className="h-20 w-20 drop-shadow-sm" />
          <h1 className="mt-5 text-[34px] font-bold leading-tight tracking-tight text-ink">Welcome</h1>
          <p className="mt-2 text-[17px] text-ink-2">Keep track of every renovation expense, and always know how much of the budget is left.</p>
        </div>
        {mode === 'new' ? (
          <form
            className="space-y-6"
            onSubmit={(e) => {
              e.preventDefault();
              start();
            }}
          >
            <Field label="Project name" htmlFor={ids.name}>
              <Input id={ids.name} value={name} onChange={(e) => setName(e.target.value)} placeholder="Home Renovation" className="bg-surface" />
            </Field>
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
        ) : (
          <form
            className="space-y-6"
            onSubmit={(e) => {
              e.preventDefault();
              void doConnect();
            }}
          >
            <p className="text-center text-[17px] text-ink-2">Enter the passcode to bring in the expenses from your other device.</p>
            <Field label="Passcode" htmlFor={ids.code} error={error}>
              <Input id={ids.code} type="password" autoComplete="current-password" value={code} onChange={(e) => setCode(e.target.value)} autoFocus className="bg-surface" />
            </Field>
            <Button type="submit" variant="primary" size="lg" block disabled={busy || !code.trim()} icon={busy ? <RefreshCw className="h-5 w-5 animate-spin" /> : <KeyRound className="h-5 w-5" />}>
              Connect
            </Button>
          </form>
        )}
        {available && (
          <p className="mt-6 text-center text-[17px] text-ink-2">
            {mode === 'new' ? 'Already using it on another device?' : 'Starting fresh instead?'}{' '}
            <button
              type="button"
              className="font-semibold text-brand-ink hover:underline"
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
