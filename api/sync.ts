/**
 * Accounts + shared data (Vercel Function).
 *
 * One shared space per website: every approved person sees the same expenses.
 * - The first account created becomes the administrator.
 * - The administrator adds people, approves sign-up requests, sets roles
 *   (admin / member / viewer), turns access off, resets passwords and removes people.
 * - Passwords are stored as scrypt hashes; sessions are random tokens (only their hash is stored).
 * - Data is one JSON document saved with an atomic compare-and-set on a revision number,
 *   so two devices saving at once never overwrite each other. Receipt photos are stored separately.
 *
 * Environment variables:
 *   KV_REST_API_URL / KV_REST_API_TOKEN   (or UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN)
 *   ACCOUNT_RECOVERY_CODE                 optional: lets someone who forgot their password set a new one
 *
 * This file is intentionally self-contained (no relative imports).
 */
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';

type Role = 'admin' | 'member' | 'viewer';
type Status = 'active' | 'pending' | 'disabled';

interface User {
  username: string;
  name: string;
  role: Role;
  status: Status;
  salt: string;
  hash: string;
  createdAt: number;
  lastLoginAt?: number;
  addedBy?: string;
}

interface Session {
  u: string;
  name: string;
  role: Role;
}

const DOC = 'ec:doc';
const REV = 'ec:rev';
const SETUP = 'ec:setup';
const CONFIG = 'ec:config';
const USERS = 'ec:users';
const userKey = (u: string) => `ec:user:${u}`;
const sessionKey = (h: string) => `ec:session:${h}`;
const userSessionsKey = (u: string) => `ec:user-sessions:${u}`;
const receiptKey = (id: string) => `ec:receipt:${id}`;

const SESSION_TTL = 400 * 24 * 3600;
const FAIL_WINDOW = 15 * 60;
const MAX_RECEIPT_CHARS = 4_000_000;
const RECEIPT_ID = /^[A-Za-z0-9-]{8,64}$/;
const USERNAME = /^[a-z0-9][a-z0-9._-]{2,31}$/;
const ROLES: Role[] = ['admin', 'member', 'viewer'];

/** Atomically save the document only if nobody else saved since `baseRev`. Returns {saved(1|0), rev}. */
const CAS_SCRIPT = `
local cur = redis.call('GET', KEYS[2])
if not cur then cur = '0' end
if cur ~= ARGV[1] then return {0, cur} end
local nxt = tostring(tonumber(cur) + 1)
redis.call('SET', KEYS[1], ARGV[2])
redis.call('SET', KEYS[2], nxt)
return {1, nxt}
`;

// ---- Storage ---------------------------------------------------------------------------------

type Cmd = (string | number)[];

function config() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
  const recovery = process.env.ACCOUNT_RECOVERY_CODE || '';
  return { url: url.replace(/\/+$/, ''), token, recovery, ready: Boolean(url && token) };
}

async function redis<T = unknown>(cmd: Cmd): Promise<T> {
  const { url, token } = config();
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd.map(String)),
  });
  const body = (await res.json().catch(() => ({}))) as { result?: T; error?: string };
  if (!res.ok || body.error) throw new Error(body.error || `Storage responded ${res.status}`);
  return body.result as T;
}

async function pipeline(cmds: Cmd[]): Promise<unknown[]> {
  if (!cmds.length) return [];
  const { url, token } = config();
  const res = await fetch(`${url}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds.map((c) => c.map(String))),
  });
  const body = (await res.json().catch(() => [])) as { result?: unknown; error?: string }[];
  if (!res.ok || !Array.isArray(body)) throw new Error(`Storage responded ${res.status}`);
  return body.map((r) => r.result);
}

const parse = <T>(raw: unknown): T | null => {
  if (typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

// ---- Helpers ---------------------------------------------------------------------------------

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

function sameSecret(a: string, b: string): boolean {
  return timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
}

function scrypt(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scryptCb(password, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt);
  return { salt: salt.toString('base64'), hash: hash.toString('base64') };
}

const DUMMY_SALT = Buffer.alloc(16, 7);
async function checkPassword(password: string, user: User | null): Promise<boolean> {
  if (!user) {
    await scrypt(password, DUMMY_SALT); // same work either way, so timing doesn't reveal which usernames exist
    return false;
  }
  const key = await scrypt(password, Buffer.from(user.salt, 'base64'));
  const stored = Buffer.from(user.hash, 'base64');
  return stored.length === key.length && timingSafeEqual(stored, key);
}

const normUsername = (v: unknown) => String(v ?? '').trim().toLowerCase();

function requireUsername(v: unknown): string {
  const u = normUsername(v);
  if (!USERNAME.test(u)) throw new HttpError(400, 'Username: 3–32 letters or numbers (no spaces).');
  return u;
}

function requirePassword(v: unknown): string {
  const p = String(v ?? '');
  if (p.length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');
  if (p.length > 200) throw new HttpError(400, 'Password is too long.');
  return p;
}

function requireName(v: unknown): string {
  const n = String(v ?? '').trim().replace(/\s+/g, ' ');
  if (!n) throw new HttpError(400, 'Enter a name.');
  return n.slice(0, 40);
}

function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  return (fwd ? fwd.split(',')[0] : req.headers.get('x-real-ip') || 'unknown').trim().slice(0, 64);
}

async function limited(key: string, max: number): Promise<boolean> {
  return Number((await redis<string | null>(['GET', key])) || 0) >= max;
}

async function hit(key: string, windowSec: number) {
  await pipeline([
    ['INCR', key],
    ['EXPIRE', key, windowSec],
  ]);
}

const publicUser = (u: User) => ({ username: u.username, name: u.name, role: u.role });

async function getUser(username: string): Promise<User | null> {
  return parse<User>(await redis(['GET', userKey(username)]));
}

async function saveUser(user: User) {
  await redis(['SET', userKey(user.username), JSON.stringify(user)]);
}

async function createSession(user: User): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  const h = sha256(token);
  const s: Session = { u: user.username, name: user.name, role: user.role };
  await pipeline([
    ['SET', sessionKey(h), JSON.stringify(s), 'EX', SESSION_TTL],
    ['SADD', userSessionsKey(user.username), h],
    ['EXPIRE', userSessionsKey(user.username), SESSION_TTL],
  ]);
  return token;
}

/** Log a person out everywhere (used when their access, role or password changes). */
async function endSessions(username: string) {
  const hashes = ((await redis<string[]>(['SMEMBERS', userSessionsKey(username)])) ?? []) as string[];
  await pipeline([...hashes.map((h) => ['DEL', sessionKey(h)] as Cmd), ['DEL', userSessionsKey(username)]]);
}

function bearer(req: Request): string {
  return (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
}

async function readSession(req: Request): Promise<{ s: Session; h: string } | null> {
  const token = bearer(req);
  if (!token) return null;
  const h = sha256(token);
  const [raw] = await pipeline([
    ['GET', sessionKey(h)],
    ['EXPIRE', sessionKey(h), SESSION_TTL],
  ]);
  const s = parse<Session>(raw);
  return s ? { s, h } : null;
}

async function siteConfig(): Promise<{ allowSignup: boolean }> {
  const c = parse<{ allowSignup?: boolean }>(await redis(['GET', CONFIG]));
  return { allowSignup: c?.allowSignup ?? true };
}

function looksLikeDoc(doc: unknown): boolean {
  if (!doc || typeof doc !== 'object') return false;
  const d = doc as Record<string, unknown>;
  return ['expenses', 'categories', 'rooms', 'vendors'].every((k) => Array.isArray(d[k])) && typeof d.settings === 'object';
}

async function activeAdmins(except?: string): Promise<number> {
  const names = ((await redis<string[]>(['SMEMBERS', USERS])) ?? []).filter((n) => n !== except);
  if (!names.length) return 0;
  const raws = await redis<(string | null)[]>(['MGET', ...names.map(userKey)]);
  return raws.map((r) => parse<User>(r)).filter((u) => u && u.role === 'admin' && u.status === 'active').length;
}

// ---- Handlers --------------------------------------------------------------------------------

export async function GET(request: Request): Promise<Response> {
  try {
    const cfg = config();
    if (!cfg.ready) return json({ configured: false });
    if (bearer(request)) {
      const session = await readSession(request);
      if (!session) return json({ error: 'Please log in again.' }, 401);
      const rev = await redis<string | null>(['GET', REV]);
      return json({ configured: true, rev: rev ?? '0', user: { username: session.s.u, name: session.s.name, role: session.s.role } });
    }
    const [setup, conf] = await redis<(string | null)[]>(['MGET', SETUP, CONFIG]);
    return json({
      configured: true,
      needsSetup: !setup,
      allowSignup: parse<{ allowSignup?: boolean }>(conf)?.allowSignup ?? true,
      recovery: Boolean(cfg.recovery),
    });
  } catch (err) {
    console.error('GET failed', err);
    return json({ error: 'Cloud storage is not reachable right now.' }, 502);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    if (!config().ready) return json({ error: 'Accounts are not switched on for this website.' }, 503);
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return json({ error: 'Invalid request.' }, 400);
    }
    const action = String(body.action ?? '');
    const ip = clientIp(request);

    // ---- Public actions ----
    if (action === 'setup') {
      if (await redis(['GET', SETUP])) return json({ error: 'This website is already set up. Please log in.' }, 409);
      const username = requireUsername(body.username);
      const password = requirePassword(body.password);
      const name = requireName(body.name);
      if ((await redis(['SET', SETUP, username, 'NX'])) !== 'OK') return json({ error: 'This website is already set up. Please log in.' }, 409);
      const user: User = { username, name, role: 'admin', status: 'active', createdAt: Date.now(), lastLoginAt: Date.now(), ...(await hashPassword(password)) };
      await pipeline([
        ['SET', userKey(username), JSON.stringify(user)],
        ['SADD', USERS, username],
      ]);
      return json({ token: await createSession(user), user: publicUser(user) });
    }

    if (action === 'login') {
      const username = normUsername(body.username);
      const password = String(body.password ?? '');
      const ipKey = `ec:fail:ip:${ip}`;
      const userFailKey = `ec:fail:user:${username}`;
      if ((await limited(ipKey, 30)) || (await limited(userFailKey, 10))) {
        return json({ error: 'Too many wrong attempts. Please try again in 15 minutes.' }, 429);
      }
      const user = username ? await getUser(username) : null;
      if (!(await checkPassword(password, user)) || !user) {
        await pipeline([
          ['INCR', ipKey],
          ['EXPIRE', ipKey, FAIL_WINDOW],
          ['INCR', userFailKey],
          ['EXPIRE', userFailKey, FAIL_WINDOW],
        ]);
        return json({ error: 'Wrong username or password.' }, 401);
      }
      if (user.status === 'pending') return json({ error: 'Your request to join is waiting for the administrator to approve it.' }, 403);
      if (user.status === 'disabled') return json({ error: 'Your access has been turned off. Please ask the administrator.' }, 403);
      user.lastLoginAt = Date.now();
      await pipeline([
        ['SET', userKey(username), JSON.stringify(user)],
        ['DEL', userFailKey],
      ]);
      return json({ token: await createSession(user), user: publicUser(user) });
    }

    if (action === 'request') {
      if (!(await redis(['GET', SETUP]))) return json({ error: 'This website is not set up yet.' }, 409);
      if (!(await siteConfig()).allowSignup) return json({ error: 'New sign-ups are turned off. Please ask the administrator to add you.' }, 403);
      const rl = `ec:rl:request:${ip}`;
      if (await limited(rl, 5)) return json({ error: 'Too many requests. Please try again tomorrow.' }, 429);
      const username = requireUsername(body.username);
      const password = requirePassword(body.password);
      const name = requireName(body.name);
      const user: User = { username, name, role: 'member', status: 'pending', createdAt: Date.now(), ...(await hashPassword(password)) };
      if ((await redis(['SET', userKey(username), JSON.stringify(user), 'NX'])) !== 'OK') return json({ error: 'That username is taken. Please choose another.' }, 409);
      await pipeline([['SADD', USERS, username]]);
      await hit(rl, 24 * 3600);
      return json({ pending: true });
    }

    if (action === 'recover') {
      const code = config().recovery;
      if (!code) return json({ error: 'Password reset is not switched on for this website.' }, 404);
      const rl = `ec:fail:ip:${ip}`;
      if (await limited(rl, 30)) return json({ error: 'Too many wrong attempts. Please try again in 15 minutes.' }, 429);
      const username = normUsername(body.username);
      const user = username ? await getUser(username) : null;
      if (!user || !sameSecret(String(body.code ?? ''), code)) {
        await hit(rl, FAIL_WINDOW);
        return json({ error: 'The username or recovery code is not right.' }, 401);
      }
      Object.assign(user, await hashPassword(requirePassword(body.password)));
      await saveUser(user);
      await endSessions(username);
      if (user.status !== 'active') return json({ ok: true, pending: user.status === 'pending' });
      return json({ token: await createSession(user), user: publicUser(user) });
    }

    // ---- Everything below needs a login ----
    const session = await readSession(request);
    if (!session) return json({ error: 'Please log in again.' }, 401);
    const me = session.s;
    const canEdit = me.role !== 'viewer';

    switch (action) {
      case 'logout': {
        await pipeline([
          ['DEL', sessionKey(session.h)],
          ['SREM', userSessionsKey(me.u), session.h],
        ]);
        return json({ ok: true });
      }
      case 'change-password': {
        const user = await getUser(me.u);
        if (!user || !(await checkPassword(String(body.current ?? ''), user))) return json({ error: 'Your current password is not right.' }, 400);
        Object.assign(user, await hashPassword(requirePassword(body.password)));
        await saveUser(user);
        await endSessions(me.u);
        return json({ token: await createSession(user), user: publicUser(user) });
      }
      case 'pull': {
        const [doc, rev] = await redis<(string | null)[]>(['MGET', DOC, REV]);
        return json({ doc: doc ? JSON.parse(doc) : null, rev: rev ?? '0' });
      }
      case 'push': {
        if (!canEdit) return json({ error: 'You can only view expenses.' }, 403);
        if (!looksLikeDoc(body.doc)) return json({ error: 'Invalid data.' }, 400);
        const [saved, rev] = await redis<[number, string]>(['EVAL', CAS_SCRIPT, 2, DOC, REV, String(body.baseRev ?? '0'), JSON.stringify(body.doc)]);
        if (Number(saved) !== 1) return json({ ok: false, rev: String(rev) }, 409);
        return json({ ok: true, rev: String(rev) });
      }
      case 'receipt-get':
      case 'receipt-put':
      case 'receipt-delete': {
        const id = String(body.id ?? '');
        if (!RECEIPT_ID.test(id)) return json({ error: 'Invalid receipt id.' }, 400);
        if (action === 'receipt-get') {
          const data = await redis<string | null>(['GET', receiptKey(id)]);
          return data ? json({ data }) : json({ error: 'Not found.' }, 404);
        }
        if (!canEdit) return json({ error: 'You can only view expenses.' }, 403);
        if (action === 'receipt-delete') {
          await redis(['DEL', receiptKey(id)]);
          return json({ ok: true });
        }
        const data = body.data;
        if (typeof data !== 'string' || !data.startsWith('data:image/') || data.length > MAX_RECEIPT_CHARS) return json({ error: 'Invalid or too large image.' }, 400);
        await redis(['SET', receiptKey(id), data]);
        return json({ ok: true });
      }
    }

    // ---- Administrator only ----
    if (!action.startsWith('admin-')) return json({ error: 'Unknown action.' }, 400);
    if (me.role !== 'admin') return json({ error: 'Only the administrator can do this.' }, 403);

    switch (action) {
      case 'admin-list': {
        const names = (await redis<string[]>(['SMEMBERS', USERS])) ?? [];
        const raws = names.length ? await redis<(string | null)[]>(['MGET', ...names.map(userKey)]) : [];
        const users = raws
          .map((r) => parse<User>(r))
          .filter((u): u is User => !!u)
          .map((u) => ({ ...publicUser(u), status: u.status, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt, addedBy: u.addedBy }))
          .sort((a, b) => a.name.localeCompare(b.name));
        return json({ users, allowSignup: (await siteConfig()).allowSignup, me: me.u });
      }
      case 'admin-create': {
        const username = requireUsername(body.username);
        const role = ROLES.includes(body.role as Role) ? (body.role as Role) : 'member';
        const user: User = {
          username,
          name: requireName(body.name),
          role,
          status: 'active',
          createdAt: Date.now(),
          addedBy: me.u,
          ...(await hashPassword(requirePassword(body.password))),
        };
        if ((await redis(['SET', userKey(username), JSON.stringify(user), 'NX'])) !== 'OK') return json({ error: 'That username is taken. Please choose another.' }, 409);
        await redis(['SADD', USERS, username]);
        return json({ ok: true });
      }
      case 'admin-update': {
        const username = normUsername(body.username);
        const user = await getUser(username);
        if (!user) return json({ error: 'That person was not found.' }, 404);
        const role = body.role === undefined ? user.role : ROLES.includes(body.role as Role) ? (body.role as Role) : null;
        const status = body.status === undefined ? user.status : body.status === 'active' || body.status === 'disabled' ? (body.status as Status) : null;
        if (!role || !status) return json({ error: 'Invalid change.' }, 400);
        if (username === me.u && (role !== 'admin' || status !== 'active')) return json({ error: "You can't remove your own administrator access." }, 400);
        const losesAdmin = user.role === 'admin' && user.status === 'active' && (role !== 'admin' || status !== 'active');
        if (losesAdmin && (await activeAdmins(username)) === 0) return json({ error: 'There must always be at least one administrator.' }, 400);
        const changedAccess = role !== user.role || status !== user.status;
        user.role = role;
        user.status = status;
        if (body.name !== undefined) user.name = requireName(body.name);
        await saveUser(user);
        if (changedAccess) await endSessions(username);
        return json({ ok: true });
      }
      case 'admin-reset-password': {
        const username = normUsername(body.username);
        const user = await getUser(username);
        if (!user) return json({ error: 'That person was not found.' }, 404);
        Object.assign(user, await hashPassword(requirePassword(body.password)));
        await saveUser(user);
        if (username !== me.u) await endSessions(username);
        return json({ ok: true });
      }
      case 'admin-delete': {
        const username = normUsername(body.username);
        if (username === me.u) return json({ error: "You can't remove yourself." }, 400);
        const user = await getUser(username);
        if (!user) return json({ ok: true });
        if (user.role === 'admin' && user.status === 'active' && (await activeAdmins(username)) === 0) return json({ error: 'There must always be at least one administrator.' }, 400);
        await endSessions(username);
        await pipeline([
          ['DEL', userKey(username)],
          ['SREM', USERS, username],
        ]);
        return json({ ok: true });
      }
      case 'admin-settings': {
        await redis(['SET', CONFIG, JSON.stringify({ allowSignup: Boolean(body.allowSignup) })]);
        return json({ ok: true });
      }
      default:
        return json({ error: 'Unknown action.' }, 400);
    }
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    console.error('POST failed', err);
    return json({ error: 'Cloud storage is not reachable right now.' }, 502);
  }
}
