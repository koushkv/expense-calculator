import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeRedis } from './fakeRedis';
import { GET, POST } from '../api/sync';

let redis: ReturnType<typeof createFakeRedis>;

beforeEach(() => {
  redis = createFakeRedis();
  vi.stubGlobal('fetch', redis.fetch);
  process.env.KV_REST_API_URL = 'https://fake.upstash.io';
  process.env.KV_REST_API_TOKEN = 'token';
  process.env.APP_PASSCODE = 'open-sesame';
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.KV_REST_API_URL;
  delete process.env.KV_REST_API_TOKEN;
  delete process.env.APP_PASSCODE;
});

const req = (method: string, body?: unknown, code = 'open-sesame', ip = '1.2.3.4') =>
  new Request('https://app.test/api/sync', {
    method,
    headers: { ...(code ? { Authorization: `Bearer ${code}` } : {}), 'x-forwarded-for': ip, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });

const doc = (n: number) => ({ settings: { projectName: `v${n}` }, expenses: [], categories: [], rooms: [], vendors: [] });

describe('api/sync', () => {
  it('reports when not configured', async () => {
    delete process.env.APP_PASSCODE;
    expect(await (await GET(req('GET', undefined, ''))).json()).toEqual({ configured: false });
  });

  it('reports configured without needing a passcode, and the revision with one', async () => {
    expect(await (await GET(req('GET', undefined, ''))).json()).toEqual({ configured: true });
    expect(await (await GET(req('GET'))).json()).toEqual({ configured: true, rev: '0' });
  });

  it('rejects a wrong passcode and locks out after repeated failures', async () => {
    const bad = await POST(req('POST', { action: 'pull' }, 'nope', '9.9.9.9'));
    expect(bad.status).toBe(401);
    for (let i = 0; i < 25; i++) await POST(req('POST', { action: 'pull' }, 'nope', '9.9.9.9'));
    const locked = await POST(req('POST', { action: 'pull' }, 'open-sesame', '9.9.9.9'));
    expect(locked.status).toBe(429);
    // Other IPs are unaffected.
    expect((await POST(req('POST', { action: 'pull' }))).status).toBe(200);
  });

  it('push uses compare-and-set on the revision', async () => {
    expect(await (await POST(req('POST', { action: 'pull' }))).json()).toEqual({ doc: null, rev: '0' });
    const first = await POST(req('POST', { action: 'push', baseRev: '0', doc: doc(1) }));
    expect(await first.json()).toEqual({ ok: true, rev: '1' });
    // A second device still on rev 0 must not overwrite.
    const stale = await POST(req('POST', { action: 'push', baseRev: '0', doc: doc(2) }));
    expect(stale.status).toBe(409);
    expect(await stale.json()).toEqual({ ok: false, rev: '1' });
    const pulled = await (await POST(req('POST', { action: 'pull' }))).json();
    expect(pulled).toMatchObject({ rev: '1', doc: { settings: { projectName: 'v1' } } });
  });

  it('validates documents and receipts', async () => {
    expect((await POST(req('POST', { action: 'push', baseRev: '0', doc: { hi: 1 } }))).status).toBe(400);
    expect((await POST(req('POST', { action: 'receipt-put', id: '../../etc', data: 'data:image/jpeg;base64,AA' }))).status).toBe(400);
    expect((await POST(req('POST', { action: 'receipt-put', id: 'abcdefgh-1234', data: 'javascript:alert(1)' }))).status).toBe(400);
    expect((await POST(req('POST', { action: 'nope' }))).status).toBe(400);
  });

  it('stores, returns and deletes receipt photos', async () => {
    const id = 'abcdefgh-1234';
    expect((await POST(req('POST', { action: 'receipt-get', id }))).status).toBe(404);
    expect((await POST(req('POST', { action: 'receipt-put', id, data: 'data:image/jpeg;base64,AAAA' }))).status).toBe(200);
    expect(await (await POST(req('POST', { action: 'receipt-get', id }))).json()).toEqual({ data: 'data:image/jpeg;base64,AAAA' });
    await POST(req('POST', { action: 'receipt-delete', id }));
    expect((await POST(req('POST', { action: 'receipt-get', id }))).status).toBe(404);
  });

  it('returns a clean 502 when storage is down', async () => {
    redis.failNextRequests(5);
    const r = await POST(req('POST', { action: 'pull' }));
    expect(r.status).toBe(502);
    expect(await r.json()).toEqual({ error: 'Cloud storage is not reachable right now.' });
  });
});
