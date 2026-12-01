import { useEffect, useState, type ReactNode } from 'react';
import { CircleCheck, Info, LoaderCircle } from 'lucide-react';
import { useStore } from '../lib/store';
import { login, recoverPassword, requestAccess, setupAdmin, useSync, type Result } from '../lib/sync';
import { plural } from '../lib/format';
import { Button } from './ui/Button';
import { Field, Input, PasswordInput, useFieldId } from './ui/Field';
import { Logo } from './Logo';

type Mode = 'setup' | 'login' | 'request' | 'requested' | 'recover';

const usernameHint = 'Letters and numbers, no spaces. Not case-sensitive.';

/** Log in / first-time setup / ask to join / reset password. */
export function AuthScreen() {
  const { needsSetup, allowSignup, recovery, notice } = useSync();
  const localCount = useStore((s) => s.data.expenses.filter((e) => !e.deleted).length);
  const [mode, setMode] = useState<Mode>(needsSetup ? 'setup' : 'login');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [keepLocal, setKeepLocal] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const ids = { name: useFieldId(), user: useFieldId(), pass: useFieldId(), code: useFieldId() };

  useEffect(() => {
    if (needsSetup) setMode('setup');
    else setMode((m) => (m === 'setup' ? 'login' : m));
  }, [needsSetup]);

  const go = (m: Mode) => {
    setError(undefined);
    setMode(m);
  };

  const submit = async () => {
    setBusy(true);
    setError(undefined);
    let r: Result;
    if (mode === 'setup') r = await setupAdmin({ name, username, password }, keepLocal);
    else if (mode === 'login') r = await login({ username, password }, keepLocal);
    else if (mode === 'request') r = await requestAccess({ name, username, password });
    else r = await recoverPassword({ username, code, password }, keepLocal);
    setBusy(false);
    if (!r.ok) setError(r.error);
    else if (mode === 'request' || r.pending) go('requested');
  };

  const copy: Record<Mode, { title: string; text: ReactNode; button: string }> = {
    setup: {
      title: 'Set Up Your Family Account',
      text: 'You will be the administrator: you decide who can log in and see the expenses.',
      button: 'Create Administrator Account',
    },
    login: { title: 'Welcome', text: 'Log in to see and add your family’s expenses on any phone or computer.', button: 'Log In' },
    request: { title: 'Ask to Join', text: 'Choose a username and password. You can log in once the administrator approves your request.', button: 'Send Request' },
    requested: { title: 'Request Sent', text: 'The administrator needs to approve it. Then log in with the username and password you chose.', button: '' },
    recover: { title: 'Reset Password', text: recovery ? 'Use the recovery code from the person who set up this website.' : '', button: 'Set New Password' },
  };
  const c = copy[mode];
  const showKeep = localCount > 0 && (mode === 'setup' || mode === 'login' || mode === 'recover');

  return (
    <div className="flex min-h-dvh items-center justify-center bg-page px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo className="h-20 w-20 drop-shadow-sm" />
          <h1 className="mt-5 text-[30px] font-bold leading-tight tracking-tight text-ink">{c.title}</h1>
          {c.text && <p className="mt-2 text-[17px] text-ink-2">{c.text}</p>}
        </div>

        {notice && mode === 'login' && (
          <p className="mb-5 flex items-start gap-2 rounded-2xl bg-surface p-4 text-[15px] text-ink-2">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand-ink" /> {notice}
          </p>
        )}

        {mode === 'requested' ? (
          <div className="space-y-4">
            <div className="flex justify-center">
              <CircleCheck className="h-16 w-16 text-good" />
            </div>
            <Button variant="primary" size="lg" block onClick={() => go('login')}>
              Back to Log In
            </Button>
          </div>
        ) : mode === 'recover' && !recovery ? (
          <div className="space-y-4">
            <p className="rounded-[20px] bg-surface p-5 text-[17px] text-ink-2">
              Ask the administrator to set a new password for you: they can do it in <b className="text-ink">Settings → People</b>.
            </p>
            <Button size="lg" block onClick={() => go('login')}>
              Back to Log In
            </Button>
          </div>
        ) : (
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            {(mode === 'setup' || mode === 'request') && (
              <Field label="Your name" htmlFor={ids.name} hint="Shown on the expenses you add.">
                <Input id={ids.name} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="e.g. Koushik" className="bg-surface" />
              </Field>
            )}
            <Field label="Username" htmlFor={ids.user} hint={mode === 'setup' || mode === 'request' ? usernameHint : undefined}>
              <Input
                id={ids.user}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="bg-surface"
              />
            </Field>
            {mode === 'recover' && (
              <Field label="Recovery code" htmlFor={ids.code}>
                <PasswordInput id={ids.code} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" className="bg-surface" />
              </Field>
            )}
            <Field
              label={mode === 'recover' ? 'New password' : 'Password'}
              htmlFor={ids.pass}
              hint={mode === 'login' ? undefined : 'At least 8 characters.'}
            >
              <PasswordInput
                id={ids.pass}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="bg-surface"
              />
            </Field>

            {showKeep && (
              <label className="flex cursor-pointer items-start gap-3 rounded-[20px] bg-surface p-4">
                <input type="checkbox" checked={keepLocal} onChange={(e) => setKeepLocal(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--brand)]" />
                <span className="text-[15px] text-ink-2">
                  <b className="text-ink">Keep the {plural(localCount, 'expense')} on this device</b>
                  <br />
                  They will be added to the family account so everyone can see them.
                </span>
              </label>
            )}

            {error && <p className="rounded-2xl bg-bad-soft px-4 py-3 text-[15px] font-medium text-bad">{error}</p>}

            <Button type="submit" variant="primary" size="lg" block disabled={busy} icon={busy ? <LoaderCircle className="h-5 w-5 animate-spin" /> : undefined}>
              {c.button}
            </Button>
          </form>
        )}

        {mode !== 'setup' && mode !== 'requested' && (
          <div className="mt-6 flex flex-col items-center gap-2 text-[17px]">
            {mode !== 'login' && (
              <button type="button" className="font-semibold text-brand-ink hover:underline" onClick={() => go('login')}>
                I already have a login
              </button>
            )}
            {mode === 'login' && allowSignup && (
              <p className="text-ink-2">
                New here?{' '}
                <button type="button" className="font-semibold text-brand-ink hover:underline" onClick={() => go('request')}>
                  Ask to join
                </button>
              </p>
            )}
            {mode === 'login' && (
              <button type="button" className="text-[15px] text-ink-2 hover:underline" onClick={() => go('recover')}>
                Forgot password?
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
