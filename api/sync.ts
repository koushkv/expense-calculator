/**
 * Cloud sync endpoint (Vercel Function).
 *
 * Stores one JSON document (all expenses, categories, rooms, vendors and settings) plus receipt
 * photos in Upstash Redis. Devices merge on their side and save with an atomic compare-and-set on a
 * revision number, so two devices saving at the same moment can never silently overwrite each other.
 *
 * Environment variables:
 *   KV_REST_API_URL / KV_REST_API_TOKEN   (or UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN)
 *   APP_PASSCODE                          the passcode entered on each device
 *
 * This file is intentionally self-contained (no relative imports).
 */
import { createHash, timingSafeEqual } from 'node:crypto';

const DOC_KEY = 'ec:doc';
const REV_KEY = 'ec:rev';
const RECEIPT_PREFIX = 'ec:receipt:';
const MAX_FAILS = 20;
const FAIL_WINDOW_SECONDS = 15 * 60;
const MAX_RECEIPT_CHARS = 4_000_000;
const RECEIPT_ID = /^[A-Za-z0-9-]{8,64}$/;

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

type Cmd = (string | number)[];

function config() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
  const passcode = process.env.APP_PASSCODE || '';
  return { url: url.replace(/\/+$/, ''), token, passcode, ready: Boolean(url && token && passcode) };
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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function sameSecret(given: string, expected: string): boolean {
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  return (fwd ? fwd.split(',')[0] : req.headers.get('x-real-ip') || 'unknown').trim().slice(0, 64);
}

/** Returns an error response when the request is not allowed, or null when it is. */
async function authorize(req: Request): Promise<Response | null> {
  const cfg = config();
  if (!cfg.ready) return json({ error: 'Sync is not set up on the server.' }, 503);
  const failKey = `ec:fail:${clientIp(req)}`;
  const fails = Number((await redis<string | null>(['GET', failKey])) || 0);
  if (fails >= MAX_FAILS) return json({ error: 'Too many wrong attempts. Please try again in 15 minutes.' }, 429);
  const given = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!given || !sameSecret(given, cfg.passcode)) {
    await pipeline([
      ['INCR', failKey],
      ['EXPIRE', failKey, FAIL_WINDOW_SECONDS],
    ]);
    return json({ error: 'Wrong passcode.' }, 401);
  }
  return null;
}

function looksLikeDoc(doc: unknown): boolean {
  if (!doc || typeof doc !== 'object') return false;
  const d = doc as Record<string, unknown>;
  return ['expenses', 'categories', 'rooms', 'vendors'].every((k) => Array.isArray(d[k])) && typeof d.settings === 'object';
}

export async function GET(request: Request): Promise<Response> {
  try {
    const cfg = config();
    if (!cfg.ready) return json({ configured: false });
    if (!request.headers.get('authorization')) return json({ configured: true });
    const denied = await authorize(request);
    if (denied) return denied;
    const rev = await redis<string | null>(['GET', REV_KEY]);
    return json({ configured: true, rev: rev ?? '0' });
  } catch (err) {
    console.error('sync GET failed', err);
    return json({ error: 'Cloud storage is not reachable right now.' }, 502);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const denied = await authorize(request);
    if (denied) return denied;

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return json({ error: 'Invalid request.' }, 400);
    }

    switch (body.action) {
      case 'pull': {
        const [doc, rev] = await redis<(string | null)[]>(['MGET', DOC_KEY, REV_KEY]);
        return json({ doc: doc ? JSON.parse(doc) : null, rev: rev ?? '0' });
      }
      case 'push': {
        if (!looksLikeDoc(body.doc)) return json({ error: 'Invalid data.' }, 400);
        const baseRev = String(body.baseRev ?? '0');
        const [saved, rev] = await redis<[number, string]>(['EVAL', CAS_SCRIPT, 2, DOC_KEY, REV_KEY, baseRev, JSON.stringify(body.doc)]);
        if (Number(saved) !== 1) return json({ ok: false, rev: String(rev) }, 409);
        return json({ ok: true, rev: String(rev) });
      }
      case 'receipt-get':
      case 'receipt-put':
      case 'receipt-delete': {
        const id = String(body.id ?? '');
        if (!RECEIPT_ID.test(id)) return json({ error: 'Invalid receipt id.' }, 400);
        const key = RECEIPT_PREFIX + id;
        if (body.action === 'receipt-get') {
          const data = await redis<string | null>(['GET', key]);
          return data ? json({ data }) : json({ error: 'Not found.' }, 404);
        }
        if (body.action === 'receipt-delete') {
          await redis(['DEL', key]);
          return json({ ok: true });
        }
        const data = body.data;
        if (typeof data !== 'string' || !data.startsWith('data:image/') || data.length > MAX_RECEIPT_CHARS) {
          return json({ error: 'Invalid or too large image.' }, 400);
        }
        await redis(['SET', key, data]);
        return json({ ok: true });
      }
      default:
        return json({ error: 'Unknown action.' }, 400);
    }
  } catch (err) {
    console.error('sync POST failed', err);
    return json({ error: 'Cloud storage is not reachable right now.' }, 502);
  }
}
