import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeRedis } from './fakeRedis';
import { GET, POST } from '../api/sync';

let redis: ReturnType<typeof createFakeRedis>;

beforeEach(() => {
  redis = createFakeRedis();
  vi.stubGlobal('fetch', redis.fetch);
  process.env.KV_REST_API_URL = 'https://fake.upstash.io';
  process.env.KV_REST_API_TOKEN = 'token';
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.KV_REST_API_URL;
  delete process.env.KV_REST_API_TOKEN;
  delete process.env.ACCOUNT_RECOVERY_CODE;
});

let ipCounter = 1;
const req = (method: string, body?: unknown, token?: string, ip = '1.2.3.4') =>
  new Request('https://app.test/api/sync', {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'x-forwarded-for': ip, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
const post = async (body: Record<string, unknown>, token?: string, ip?: string) => {
  const r = await POST(req('POST', body, token, ip));
  return { status: r.status, body: (await r.json()) as Record<string, any> };
};
const doc = (n: number) => ({ settings: { projectName: `v${n}` }, expenses: [], categories: [], rooms: [], vendors: [] });

async function setupAdmin() {
  const r = await post({ action: 'setup', username: 'Koushik', password: 'admin-pass-1', name: 'Koushik' });
  expect(r.status).toBe(200);
  return r.body.token as string;
}

describe('setup and status', () => {
  it('reports when storage is not configured', async () => {
    delete process.env.KV_REST_API_URL;
    expect(await (await GET(req('GET'))).json()).toEqual({ configured: false });
  });

  it('asks for setup first, and only allows it once', async () => {
    expect(await (await GET(req('GET'))).json()).toMatchObject({ configured: true, needsSetup: true, allowSignup: true, recovery: false });
    const token = await setupAdmin();
    expect(await (await GET(req('GET'))).json()).toMatchObject({ needsSetup: false });
    expect(await (await GET(req('GET', undefined, token))).json()).toEqual({ configured: true, rev: '0', user: { username: 'koushik', name: 'Koushik', role: 'admin' } });
    expect((await post({ action: 'setup', username: 'intruder', password: 'whatever-123', name: 'X' })).status).toBe(409);
  });

  it('stores passwords hashed, never in plain text', async () => {
    await setupAdmin();
    const raw = redis.store.get('ec:user:koushik')!;
    expect(raw).not.toContain('admin-pass-1');
    expect(JSON.parse(raw)).toMatchObject({ role: 'admin', status: 'active' });
  });

  it('validates usernames and passwords', async () => {
    expect((await post({ action: 'setup', username: 'a b', password: 'longenough', name: 'A' })).status).toBe(400);
    expect((await post({ action: 'setup', username: 'abc', password: 'short', name: 'A' })).status).toBe(400);
  });
});

describe('login', () => {
  it('logs in with the right password only, and rate-limits guessing', async () => {
    await setupAdmin();
    expect((await post({ action: 'login', username: 'KOUSHIK', password: 'admin-pass-1' })).status).toBe(200);
    const ip = `9.9.9.${ipCounter++}`;
    const wrong = await post({ action: 'login', username: 'koushik', password: 'nope-nope' }, undefined, ip);
    expect(wrong).toMatchObject({ status: 401, body: { error: 'Wrong username or password.' } });
    for (let i = 0; i < 10; i++) await post({ action: 'login', username: 'koushik', password: 'nope-nope' }, undefined, ip);
    expect((await post({ action: 'login', username: 'koushik', password: 'admin-pass-1' }, undefined, ip)).status).toBe(429);
  });

  it('logout ends the session', async () => {
    const token = await setupAdmin();
    expect((await post({ action: 'logout' }, token)).status).toBe(200);
    expect((await post({ action: 'pull' }, token)).status).toBe(401);
  });
});

describe('administrator controls', () => {
  it('sign-up requests wait for approval, and can be switched off', async () => {
    const admin = await setupAdmin();
    expect(await post({ action: 'request', username: 'ravi', password: 'ravi-pass-1', name: 'Ravi' })).toMatchObject({ status: 200, body: { pending: true } });
    expect((await post({ action: 'login', username: 'ravi', password: 'ravi-pass-1' })).status).toBe(403);

    const list = await post({ action: 'admin-list' }, admin);
    expect(list.body.users.find((u: { username: string }) => u.username === 'ravi')).toMatchObject({ status: 'pending', role: 'member' });

    await post({ action: 'admin-update', username: 'ravi', status: 'active' }, admin);
    expect((await post({ action: 'login', username: 'ravi', password: 'ravi-pass-1' })).status).toBe(200);

    await post({ action: 'admin-settings', allowSignup: false }, admin);
    expect((await post({ action: 'request', username: 'someone', password: 'some-pass-1', name: 'S' })).status).toBe(403);
    expect(await (await GET(req('GET'))).json()).toMatchObject({ allowSignup: false });
  });

  it('adds people directly, with roles; viewers cannot change data', async () => {
    const admin = await setupAdmin();
    expect((await post({ action: 'admin-create', username: 'appa', name: 'Appa', password: 'appa-pass-1', role: 'member' }, admin)).status).toBe(200);
    expect((await post({ action: 'admin-create', username: 'amma', name: 'Amma', password: 'amma-pass-1', role: 'viewer' }, admin)).status).toBe(200);
    expect((await post({ action: 'admin-create', username: 'appa', name: 'Dup', password: 'dup-pass-11' }, admin)).status).toBe(409);

    const appa = (await post({ action: 'login', username: 'appa', password: 'appa-pass-1' })).body.token;
    const amma = (await post({ action: 'login', username: 'amma', password: 'amma-pass-1' })).body.token;
    expect((await post({ action: 'push', baseRev: '0', doc: doc(1) }, appa)).body).toEqual({ ok: true, rev: '1' });
    expect((await post({ action: 'pull' }, amma)).body).toMatchObject({ rev: '1', doc: { settings: { projectName: 'v1' } } });
    expect((await post({ action: 'push', baseRev: '1', doc: doc(2) }, amma)).status).toBe(403);
    expect((await post({ action: 'receipt-put', id: 'abcdefgh-1', data: 'data:image/jpeg;base64,AA' }, amma)).status).toBe(403);
    // Only admins manage people
    expect((await post({ action: 'admin-list' }, appa)).status).toBe(403);
  });

  it('turning access off or changing a role logs that person out immediately', async () => {
    const admin = await setupAdmin();
    await post({ action: 'admin-create', username: 'ravi', name: 'Ravi', password: 'ravi-pass-1' }, admin);
    const ravi = (await post({ action: 'login', username: 'ravi', password: 'ravi-pass-1' })).body.token;
    await post({ action: 'admin-update', username: 'ravi', status: 'disabled' }, admin);
    expect((await post({ action: 'pull' }, ravi)).status).toBe(401);
    expect((await post({ action: 'login', username: 'ravi', password: 'ravi-pass-1' })).body.error).toMatch(/turned off/);

    await post({ action: 'admin-update', username: 'ravi', status: 'active' }, admin);
    const again = (await post({ action: 'login', username: 'ravi', password: 'ravi-pass-1' })).body.token;
    await post({ action: 'admin-update', username: 'ravi', role: 'viewer' }, admin);
    expect((await post({ action: 'pull' }, again)).status).toBe(401);
    expect((await post({ action: 'login', username: 'ravi', password: 'ravi-pass-1' })).body.user.role).toBe('viewer');
  });

  it('resets passwords and removes people', async () => {
    const admin = await setupAdmin();
    await post({ action: 'admin-create', username: 'ravi', name: 'Ravi', password: 'ravi-pass-1' }, admin);
    const old = (await post({ action: 'login', username: 'ravi', password: 'ravi-pass-1' })).body.token;
    await post({ action: 'admin-reset-password', username: 'ravi', password: 'brand-new-1' }, admin);
    expect((await post({ action: 'pull' }, old)).status).toBe(401);
    expect((await post({ action: 'login', username: 'ravi', password: 'brand-new-1' })).status).toBe(200);
    await post({ action: 'admin-delete', username: 'ravi' }, admin);
    expect((await post({ action: 'login', username: 'ravi', password: 'brand-new-1' })).status).toBe(401);
  });

  it('never leaves the website without an administrator', async () => {
    const admin = await setupAdmin();
    expect((await post({ action: 'admin-update', username: 'koushik', role: 'member' }, admin)).status).toBe(400);
    expect((await post({ action: 'admin-delete', username: 'koushik' }, admin)).status).toBe(400);
    await post({ action: 'admin-create', username: 'appa', name: 'Appa', password: 'appa-pass-1', role: 'admin' }, admin);
    const appa = (await post({ action: 'login', username: 'appa', password: 'appa-pass-1' })).body.token;
    // With a second admin, one admin may remove the other.
    expect((await post({ action: 'admin-update', username: 'koushik', role: 'member' }, appa)).status).toBe(200);
  });
});

describe('passwords', () => {
  it('change-password needs the current one and logs out other devices', async () => {
    const t1 = await setupAdmin();
    const t2 = (await post({ action: 'login', username: 'koushik', password: 'admin-pass-1' })).body.token;
    expect((await post({ action: 'change-password', current: 'wrong-one', password: 'next-pass-1' }, t1)).status).toBe(400);
    const changed = await post({ action: 'change-password', current: 'admin-pass-1', password: 'next-pass-1' }, t1);
    expect(changed.status).toBe(200);
    expect((await post({ action: 'pull' }, t2)).status).toBe(401);
    expect((await post({ action: 'pull' }, changed.body.token)).status).toBe(200);
  });

  it('recovery code resets a forgotten password only when configured', async () => {
    await setupAdmin();
    expect((await post({ action: 'recover', username: 'koushik', code: 'x', password: 'new-pass-11' })).status).toBe(404);
    process.env.ACCOUNT_RECOVERY_CODE = 'family-secret';
    expect((await post({ action: 'recover', username: 'koushik', code: 'wrong', password: 'new-pass-11' })).status).toBe(401);
    expect((await post({ action: 'recover', username: 'koushik', code: 'family-secret', password: 'new-pass-11' })).status).toBe(200);
    expect((await post({ action: 'login', username: 'koushik', password: 'new-pass-11' })).status).toBe(200);
  });
});

describe('shared data', () => {
  it('needs a login', async () => {
    await setupAdmin();
    expect((await post({ action: 'pull' })).status).toBe(401);
    expect((await post({ action: 'pull' }, 'made-up-token')).status).toBe(401);
  });

  it('keeps data that was synced before accounts existed', async () => {
    redis.store.set('ec:doc', JSON.stringify(doc(7)));
    redis.store.set('ec:rev', '4');
    const token = await setupAdmin();
    expect((await post({ action: 'pull' }, token)).body).toMatchObject({ rev: '4', doc: { settings: { projectName: 'v7' } } });
  });

  it('push uses compare-and-set on the revision', async () => {
    const token = await setupAdmin();
    expect((await post({ action: 'push', baseRev: '0', doc: doc(1) }, token)).body).toEqual({ ok: true, rev: '1' });
    expect(await post({ action: 'push', baseRev: '0', doc: doc(2) }, token)).toMatchObject({ status: 409, body: { ok: false, rev: '1' } });
    expect((await post({ action: 'push', baseRev: '1', doc: { hi: 1 } }, token)).status).toBe(400);
  });

  it('stores and returns receipt photos', async () => {
    const token = await setupAdmin();
    const id = 'abcdefgh-1234';
    expect((await post({ action: 'receipt-put', id: '../etc', data: 'data:image/jpeg;base64,AA' }, token)).status).toBe(400);
    expect((await post({ action: 'receipt-put', id, data: 'javascript:alert(1)' }, token)).status).toBe(400);
    expect((await post({ action: 'receipt-put', id, data: 'data:image/jpeg;base64,AAAA' }, token)).status).toBe(200);
    expect((await post({ action: 'receipt-get', id }, token)).body).toEqual({ data: 'data:image/jpeg;base64,AAAA' });
    await post({ action: 'receipt-delete', id }, token);
    expect((await post({ action: 'receipt-get', id }, token)).status).toBe(404);
  });

  it('returns a clean 502 when storage is down', async () => {
    const token = await setupAdmin();
    redis.failNextRequests(5);
    expect(await post({ action: 'pull' }, token)).toMatchObject({ status: 502, body: { error: 'Cloud storage is not reachable right now.' } });
  });
});
