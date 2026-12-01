import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, LoaderCircle, Share2, Copy, UserPlus, RefreshCw } from 'lucide-react';
import { admin, useSync, type Person, type Role } from '../lib/sync';
import { timeAgo } from '../lib/format';
import { Group, PageTitle, Row } from '../components/ui/List';
import { Button } from '../components/ui/Button';
import { Field, Input, PasswordInput, Segmented, Switch, useFieldId } from '../components/ui/Field';
import { Sheet } from '../components/ui/Sheet';
import { confirm } from '../components/ui/Confirm';
import { toast } from '../components/ui/Toast';
import { ROLE_LABEL } from '../components/Layout';

const ROLE_HELP: Record<Role, string> = {
  admin: 'Can add and edit expenses, and manage people.',
  member: 'Can add and edit expenses.',
  viewer: 'Can only see expenses.',
};

const WORDS = ['mango', 'river', 'lotus', 'tiger', 'cloud', 'maple', 'pearl', 'cedar', 'amber', 'coral', 'jade', 'olive', 'sunny', 'brick', 'paint', 'tulip'];
function suggestPassword() {
  const r = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
  return `${WORDS[r(WORDS.length)]}-${WORDS[r(WORDS.length)]}-${10 + r(90)}`;
}

function Avatar({ name, dim }: { name: string; dim?: boolean }) {
  return (
    <span className={`flex h-10 w-10 items-center justify-center rounded-full text-[17px] font-semibold ${dim ? 'bg-fill text-ink-3' : 'bg-brand-soft text-brand-ink'}`}>
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

export function People() {
  const me = useSync((s) => s.user);
  const [people, setPeople] = useState<Person[]>();
  const [allowSignup, setAllowSignup] = useState(true);
  const [error, setError] = useState<string>();
  const [open, setOpen] = useState<Person | 'add'>();

  const load = useCallback(async () => {
    try {
      const r = await admin.list();
      setPeople(r.users);
      setAllowSignup(r.allowSignup);
      setError(undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load people.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn();
      toast(done);
      await load();
      return true;
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Something went wrong.', { tone: 'error' });
      return false;
    }
  };

  const pending = people?.filter((p) => p.status === 'pending') ?? [];
  const members = people?.filter((p) => p.status !== 'pending') ?? [];

  return (
    <div className="space-y-8">
      <div>
        <Link to="/settings" className="-ml-2 mb-2 inline-flex items-center gap-0.5 rounded-full px-2 py-1 text-[17px] text-brand-ink hover:bg-hover">
          <ChevronLeft className="h-5 w-5" /> Settings
        </Link>
        <PageTitle title="People" />
        <p className="-mt-4 text-[17px] text-ink-2">Everyone here can log in and sees the same expenses. You decide who gets in.</p>
      </div>

      {error && (
        <div className="rounded-[20px] bg-surface p-5 text-center">
          <p className="text-[17px] text-bad">{error}</p>
          <Button className="mt-3" icon={<RefreshCw className="h-4 w-4" />} onClick={() => void load()}>
            Try Again
          </Button>
        </div>
      )}
      {!people && !error && <LoaderCircle className="mx-auto h-7 w-7 animate-spin text-ink-3" />}

      {pending.length > 0 && (
        <Group title={`Asking to join (${pending.length})`}>
          {pending.map((p) => (
            <div key={p.username} className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
              <Avatar name={p.name} />
              <div className="min-w-[9rem] flex-1">
                <div className="truncate text-[17px] text-ink">{p.name}</div>
                <div className="truncate text-[15px] text-ink-2">
                  @{p.username} · asked {timeAgo(p.createdAt)}
                </div>
              </div>
              <div className="ml-auto flex gap-2">
                <Button
                  size="sm"
                  variant="plain"
                  className="text-bad"
                  onClick={async () => {
                    if (await confirm({ title: `Decline ${p.name}?`, message: 'Their request will be removed.', confirmLabel: 'Decline', danger: true }))
                      await act(() => admin.remove(p.username), 'Request declined');
                  }}
                >
                  Decline
                </Button>
                <Button size="sm" variant="primary" onClick={() => void act(() => admin.update({ username: p.username, status: 'active' }), `${p.name} can now log in`)}>
                  Approve
                </Button>
              </div>
            </div>
          ))}
        </Group>
      )}

      {people && (
        <Group title="Has access">
          {members.map((p) => (
            <Row
              key={p.username}
              icon={<Avatar name={p.name} dim={p.status === 'disabled'} />}
              title={
                <>
                  {p.name}
                  {p.username === me?.username && <span className="text-ink-2"> (you)</span>}
                </>
              }
              subtitle={
                p.status === 'disabled'
                  ? 'Access turned off'
                  : `${ROLE_LABEL[p.role]} · ${p.lastLoginAt ? `last seen ${timeAgo(p.lastLoginAt)}` : 'not logged in yet'}`
              }
              onClick={() => setOpen(p)}
            />
          ))}
          <Row icon={<span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-white"><UserPlus className="h-5 w-5" /></span>} title={<span className="text-brand-ink">Add Person</span>} onClick={() => setOpen('add')} chevron={false} />
        </Group>
      )}

      {people && (
        <Group footer="When on, people can ask to join from the login screen. They can't see anything until you approve them.">
          <div className="flex min-h-[56px] items-center gap-3 px-4">
            <span className="flex-1 text-[17px] text-ink">Allow requests to join</span>
            <Switch
              label="Allow requests to join"
              checked={allowSignup}
              onChange={(v) => {
                setAllowSignup(v);
                void act(() => admin.settings(v), v ? 'People can ask to join' : 'Requests to join are off');
              }}
            />
          </div>
        </Group>
      )}

      {open === 'add' && <AddPerson onClose={() => setOpen(undefined)} onDone={() => void load()} />}
      {open && open !== 'add' && <PersonSheet person={open} isMe={open.username === me?.username} act={act} onClose={() => setOpen(undefined)} />}
    </div>
  );
}

function PersonSheet({
  person,
  isMe,
  act,
  onClose,
}: {
  person: Person;
  isMe: boolean;
  act: (fn: () => Promise<unknown>, done: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const [role, setRole] = useState<Role>(person.role);
  const [password, setPassword] = useState('');
  const passId = useFieldId();

  return (
    <Sheet open onClose={onClose} title={person.name} subtitle={`@${person.username}`} closeLabel="Done">
      <div className="space-y-6">
        <Field label="What can they do?">
          <Segmented<Role>
            ariaLabel="Role"
            value={role}
            onChange={async (r) => {
              if (isMe) return;
              setRole(r);
              if (!(await act(() => admin.update({ username: person.username, role: r }), `${person.name} is now ${ROLE_LABEL[r].toLowerCase()}`))) setRole(person.role);
            }}
            options={[
              { value: 'admin', label: 'Admin' },
              { value: 'member', label: 'Member' },
              { value: 'viewer', label: 'View only' },
            ]}
          />
          <p className="px-1 text-[15px] text-ink-2">{isMe ? 'You are the administrator.' : ROLE_HELP[role]}</p>
        </Field>

        {!isMe && (
          <div className="rounded-[20px] bg-surface">
            <div className="flex min-h-[56px] items-center gap-3 px-4">
              <span className="flex-1 text-[17px] text-ink">Allowed to log in</span>
              <Switch
                label="Allowed to log in"
                checked={person.status === 'active'}
                onChange={(v) =>
                  void act(() => admin.update({ username: person.username, status: v ? 'active' : 'disabled' }), v ? `${person.name} can log in again` : `${person.name} can no longer log in`).then(
                    (ok) => ok && onClose(),
                  )
                }
              />
            </div>
          </div>
        )}

        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await act(() => admin.resetPassword(person.username, password), 'Password changed')) setPassword('');
          }}
        >
          <Field label="Set a new password" htmlFor={passId} hint={isMe ? undefined : 'They will be logged out and can log in with the new password.'}>
            <div className="flex gap-2">
              <div className="min-w-0 flex-1">
                <PasswordInput id={passId} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" className="bg-surface" />
              </div>
              <Button type="submit" variant="primary" disabled={password.length < 8}>
                Save
              </Button>
            </div>
          </Field>
          {!password && (
            <button type="button" className="px-1 text-[15px] font-medium text-brand-ink hover:underline" onClick={() => setPassword(suggestPassword())}>
              Suggest a password
            </button>
          )}
        </form>

        {!isMe && (
          <Button
            variant="danger"
            size="lg"
            block
            onClick={async () => {
              if (!(await confirm({ title: `Remove ${person.name}?`, message: 'They will be logged out and can no longer log in. The expenses they added stay.', confirmLabel: 'Remove', danger: true }))) return;
              if (await act(() => admin.remove(person.username), `${person.name} removed`)) onClose();
            }}
          >
            Remove {person.name}
          </Button>
        )}
      </div>
    </Sheet>
  );
}

function AddPerson({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [password, setPassword] = useState(suggestPassword);
  const [role, setRole] = useState<Role>('member');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [created, setCreated] = useState<string>();
  const ids = { name: useFieldId(), user: useFieldId(), pass: useFieldId() };

  const save = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await admin.create({ name, username, password, role });
      onDone();
      setCreated(`${location.origin}\nUsername: ${username.trim().toLowerCase()}\nPassword: ${password}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add this person.');
    } finally {
      setBusy(false);
    }
  };

  if (created) {
    const message = `Hi ${name.trim()}, you can now see our expenses here:\n${created}`;
    return (
      <Sheet open onClose={onClose} size="sm" title="Person Added" closeLabel="Done">
        <div className="space-y-4">
          <p className="text-[17px] text-ink-2">Send {name.trim()} these login details:</p>
          <pre className="whitespace-pre-wrap rounded-[20px] bg-surface p-4 font-sans text-[17px] text-ink">{created}</pre>
          <Button
            variant="primary"
            size="lg"
            block
            icon={<Share2 className="h-5 w-5" />}
            onClick={async () => {
              if (navigator.share) {
                try {
                  await navigator.share({ text: message });
                  return;
                } catch {
                  /* fall through */
                }
              }
              window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
            }}
          >
            Send on WhatsApp
          </Button>
          <Button
            size="lg"
            block
            icon={<Copy className="h-5 w-5" />}
            onClick={() => {
              void navigator.clipboard?.writeText(message).then(() => toast('Copied'));
            }}
          >
            Copy
          </Button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Add Person"
      footer={
        <Button variant="primary" size="lg" block onClick={() => void save()} disabled={busy || !name.trim() || !username.trim() || password.length < 8}>
          Add Person
        </Button>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Field label="Name" htmlFor={ids.name}>
          <Input
            id={ids.name}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!usernameTouched) setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20));
            }}
            placeholder="e.g. Appa"
            autoFocus
            className="bg-surface"
          />
        </Field>
        <Field label="Username" htmlFor={ids.user} hint="What they type to log in.">
          <Input
            id={ids.user}
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              setUsernameTouched(true);
            }}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="bg-surface"
          />
        </Field>
        <Field label="Password" htmlFor={ids.pass} hint="Easy to type on a phone. They can change it later.">
          <PasswordInput id={ids.pass} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" className="bg-surface" />
        </Field>
        <Field label="What can they do?">
          <Segmented<Role>
            ariaLabel="Role"
            value={role}
            onChange={setRole}
            options={[
              { value: 'member', label: 'Member' },
              { value: 'viewer', label: 'View only' },
              { value: 'admin', label: 'Admin' },
            ]}
          />
          <p className="px-1 text-[15px] text-ink-2">{ROLE_HELP[role]}</p>
        </Field>
        {error && <p className="rounded-2xl bg-bad-soft px-4 py-3 text-[15px] font-medium text-bad">{error}</p>}
      </form>
    </Sheet>
  );
}
