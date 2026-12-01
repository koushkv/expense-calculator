/**
 * Accounts and shared data.
 *
 * Every device keeps a full copy of the data and works offline. When accounts are switched on for the
 * website (cloud storage configured), people log in and all see the same shared data: changes are merged
 * record-by-record (newest edit wins) and saved to the server with a compare-and-set, so nothing is lost.
 * Without cloud storage the app simply works on the device ("local mode").
 */
import { create } from 'zustand';
import { useStore } from './store';
import { fingerprint, mergeData, normalizeData } from './merge';
import { KEYS, readJSON, writeJSON } from './storage';
import { setPrefs } from './prefs';
import type { AppData } from './types';
import {
  blobToDataUrl,
  clearAllReceipts,
  dataUrlToBlob,
  deleteReceiptLocal,
  getReceiptBlob,
  listPendingUploads,
  markUploaded,
  storeReceiptBlob,
} from './receipts';

export type Role = 'admin' | 'member' | 'viewer';
export interface AccountUser {
  username: string;
  name: string;
  role: Role;
}

interface SyncConfig {
  token?: string;
  user?: AccountUser;
  /** Last known answer to "are accounts switched on?", so the right screen shows instantly. */
  available?: boolean;
  lastRev?: string;
  lastFingerprint?: string;
  lastSyncAt?: number;
}

export type SyncStatus = 'checking' | 'local' | 'signed-out' | 'idle' | 'syncing' | 'offline' | 'error';

interface SyncState {
  /** Accounts are switched on for this website. null = not known yet. */
  available: boolean | null;
  needsSetup: boolean;
  allowSignup: boolean;
  recovery: boolean;
  user?: AccountUser;
  status: SyncStatus;
  lastSyncAt?: number;
  error?: string;
  /** Shown on the login screen, e.g. "Please log in again." */
  notice?: string;
}

const cfg = (): SyncConfig => readJSON<SyncConfig>(KEYS.sync) ?? {};
const saveCfg = (patch: Partial<SyncConfig>) => writeJSON(KEYS.sync, { ...cfg(), ...patch });

const initial = cfg();
export const useSync = create<SyncState>(() => ({
  available: initial.user ? true : (initial.available ?? null),
  needsSetup: false,
  allowSignup: true,
  recovery: false,
  user: initial.token ? initial.user : undefined,
  status: initial.token ? 'idle' : 'checking',
  lastSyncAt: initial.lastSyncAt,
}));

export const canEdit = (u?: AccountUser) => !u || u.role !== 'viewer';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function call<T>(method: 'GET' | 'POST', body?: Record<string, unknown>, token = cfg().token, timeoutMs = 20000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch('/api/sync', {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
      signal: ctrl.signal,
    });
  } catch {
    throw new HttpError(0, navigator.onLine ? 'Could not reach the server. Please try again.' : 'No internet connection.');
  } finally {
    clearTimeout(timer);
  }
  const type = res.headers.get('content-type') || '';
  if (!type.includes('application/json')) throw new HttpError(404, 'Accounts are not available on this website.');
  const json = (await res.json()) as T & { error?: string };
  if (!res.ok && res.status !== 409) throw new HttpError(res.status, json.error || `Error ${res.status}`);
  if (res.status === 409 && json.error) throw new HttpError(409, json.error);
  return json;
}

/** The session ended (logged out elsewhere, password changed, access turned off): back to the login screen. */
function sessionEnded(message = 'Please log in again.') {
  const { available } = cfg();
  writeJSON(KEYS.sync, { available });
  useSync.setState({ user: undefined, status: 'signed-out', notice: message, available: true });
}

/** Ask the server whether accounts are switched on (and whether it still needs its first admin). */
export async function checkAvailability(): Promise<void> {
  try {
    const r = await call<{ configured?: boolean; needsSetup?: boolean; allowSignup?: boolean; recovery?: boolean }>('GET', undefined, '', 8000);
    const available = Boolean(r.configured);
    saveCfg({ available });
    useSync.setState((s) => ({
      available,
      needsSetup: Boolean(r.needsSetup),
      allowSignup: r.allowSignup ?? true,
      recovery: Boolean(r.recovery),
      status: s.user ? s.status : available ? 'signed-out' : 'local',
    }));
  } catch {
    // Offline or no server: keep what we knew; with nothing known, the app runs on this device.
    useSync.setState((s) => {
      const available = s.available ?? false;
      return { available, status: s.user ? 'offline' : available ? 'signed-out' : 'local' };
    });
  }
}

interface AuthResult {
  token: string;
  user: AccountUser;
}

async function startSession(r: AuthResult, keepLocal: boolean) {
  if (!keepLocal) {
    useStore.getState().clearDevice();
    await clearAllReceipts().catch(() => undefined);
  }
  writeJSON(KEYS.sync, { token: r.token, user: r.user, available: true } satisfies SyncConfig);
  useSync.setState({ user: r.user, status: 'syncing', notice: undefined, error: undefined, available: true, needsSetup: false });
  await syncNow();
}

export type Result = { ok: true; pending?: boolean } | { ok: false; error: string };
const fail = (e: unknown): Result => ({ ok: false, error: e instanceof Error ? e.message : 'Something went wrong.' });

/** First person on a new website: creates the administrator account. */
export async function setupAdmin(p: { username: string; password: string; name: string }, keepLocal = true): Promise<Result> {
  try {
    await startSession(await call<AuthResult>('POST', { action: 'setup', ...p }, ''), keepLocal);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function login(p: { username: string; password: string }, keepLocal = true): Promise<Result> {
  try {
    await startSession(await call<AuthResult>('POST', { action: 'login', ...p }, ''), keepLocal);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Ask to join; the administrator has to approve it. */
export async function requestAccess(p: { username: string; password: string; name: string }): Promise<Result> {
  try {
    await call('POST', { action: 'request', ...p }, '');
    return { ok: true, pending: true };
  } catch (e) {
    return fail(e);
  }
}

export async function recoverPassword(p: { username: string; code: string; password: string }, keepLocal = true): Promise<Result> {
  try {
    const r = await call<Partial<AuthResult> & { pending?: boolean }>('POST', { action: 'recover', ...p }, '');
    if (r.token && r.user) await startSession(r as AuthResult, keepLocal);
    return { ok: true, pending: !r.token };
  } catch (e) {
    return fail(e);
  }
}

export async function changePassword(current: string, password: string): Promise<Result> {
  try {
    const r = await call<AuthResult>('POST', { action: 'change-password', current, password });
    saveCfg({ token: r.token, user: r.user });
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** True when everything on this device has reached the server. */
async function allSaved(): Promise<boolean> {
  const c = cfg();
  if (!c.lastFingerprint || fingerprint(useStore.getState().data) !== c.lastFingerprint) return false;
  if (!canEdit(c.user)) return true;
  const pending = await listPendingUploads().catch(() => []);
  const attached = new Set(useStore.getState().data.expenses.filter((e) => !e.deleted).flatMap((e) => e.receiptIds ?? []));
  return !pending.some((id) => attached.has(id));
}

/**
 * Log out and remove the data from this device (it stays in the account).
 * Refuses (unless forced) when some changes haven't been saved to the account yet.
 */
export async function logout(force = false): Promise<{ ok: boolean; unsaved?: boolean }> {
  if (!force) {
    await syncNow();
    if (!(await allSaved())) return { ok: false, unsaved: true };
  }
  call('POST', { action: 'logout' }).catch(() => undefined);
  useStore.getState().clearDevice();
  await clearAllReceipts().catch(() => undefined);
  writeJSON(KEYS.sync, { available: true });
  setPrefs({ onboarded: false });
  useSync.setState({ user: undefined, status: 'signed-out', notice: undefined, lastSyncAt: undefined });
  return { ok: true };
}

// ---- Administrator ---------------------------------------------------------------------------

export interface Person extends AccountUser {
  status: 'active' | 'pending' | 'disabled';
  createdAt: number;
  lastLoginAt?: number;
}

export const admin = {
  list: () => call<{ users: Person[]; allowSignup: boolean; me: string }>('POST', { action: 'admin-list' }),
  create: (p: { username: string; name: string; password: string; role: Role }) => call('POST', { action: 'admin-create', ...p }),
  update: (p: { username: string; role?: Role; status?: 'active' | 'disabled'; name?: string }) => call('POST', { action: 'admin-update', ...p }),
  resetPassword: (username: string, password: string) => call('POST', { action: 'admin-reset-password', username, password }),
  remove: (username: string) => call('POST', { action: 'admin-delete', username }),
  settings: (allowSignup: boolean) => call('POST', { action: 'admin-settings', allowSignup }),
};

// ---- Syncing ---------------------------------------------------------------------------------

let running: Promise<void> | null = null;
let again = false;

export function syncNow(): Promise<void> {
  if (!cfg().token) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await syncOnce();
      } while (again);
    } finally {
      running = null;
    }
  })();
  return running;
}

async function syncOnce() {
  const store = useStore.getState;
  useSync.setState({ status: 'syncing', error: undefined });
  try {
    for (let attempt = 0; attempt < 5; attempt++) {
      const c = cfg();
      const local = store().data;
      const localFp = fingerprint(local);

      // Fast path: nothing changed here since the last sync — only check whether the server changed.
      if (c.lastRev && c.lastFingerprint === localFp) {
        const r = await call<{ rev: string; user?: AccountUser }>('GET');
        if (r.user) refreshUser(r.user);
        if (r.rev === c.lastRev) break;
      }

      const pulled = await call<{ doc: unknown; rev: string }>('POST', { action: 'pull' });
      const remote: AppData | null = pulled.doc ? normalizeData(pulled.doc) : null;
      const merged = remote ? mergeData(local, remote) : local;

      // Bring the server's changes into this device (keeping anything edited while we waited).
      const current = store().data;
      const combined = mergeData(current, merged);
      if (fingerprint(combined) !== fingerprint(current)) store().applyExternal(combined);

      let rev = pulled.rev;
      const needsPush = !remote || fingerprint(merged) !== fingerprint(remote);
      if (needsPush && canEdit(c.user)) {
        const pushed = await call<{ ok: boolean; rev: string }>('POST', { action: 'push', baseRev: pulled.rev, doc: merged });
        if (!pushed.ok) continue; // Someone else saved first: pull again and merge.
        rev = pushed.rev;
      }
      const at = Date.now();
      saveCfg({ lastRev: rev, lastFingerprint: needsPush && !canEdit(c.user) ? fingerprint(remote!) : fingerprint(merged), lastSyncAt: at });
      useSync.setState({ lastSyncAt: at });
      if (canEdit(c.user) && fingerprint(store().data) !== fingerprint(merged)) again = true;
      break;
    }
    if (canEdit(cfg().user)) await syncReceipts();
    useSync.setState({ status: 'idle' });
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) sessionEnded();
    else if (!navigator.onLine || (e instanceof HttpError && e.status === 0)) useSync.setState({ status: 'offline' });
    else useSync.setState({ status: 'error', error: e instanceof Error ? e.message : 'Sync failed.' });
  }
}

function refreshUser(user: AccountUser) {
  const cur = cfg().user;
  if (!cur || cur.name !== user.name || cur.role !== user.role) {
    saveCfg({ user });
    useSync.setState({ user });
  }
}

/** Upload photos that only exist on this device (and are still attached to an expense). */
async function syncReceipts() {
  let pending: string[];
  try {
    pending = await listPendingUploads();
  } catch {
    return;
  }
  if (!pending.length) return;
  const attached = new Set<string>();
  for (const e of useStore.getState().data.expenses) if (!e.deleted) e.receiptIds?.forEach((id) => attached.add(id));
  for (const id of pending) {
    if (!attached.has(id)) continue;
    const blob = await getReceiptBlob(id);
    if (!blob) continue;
    await call('POST', { action: 'receipt-put', id, data: await blobToDataUrl(blob) });
    await markUploaded(id);
  }
}

/** Get a photo, downloading it from the account if this device doesn't have it yet. */
export async function loadReceipt(id: string): Promise<Blob | undefined> {
  const local = await getReceiptBlob(id).catch(() => undefined);
  if (local) return local;
  if (!cfg().token) return undefined;
  try {
    const r = await call<{ data: string }>('POST', { action: 'receipt-get', id });
    const blob = await dataUrlToBlob(r.data);
    await storeReceiptBlob(id, blob, true).catch(() => undefined);
    return blob;
  } catch {
    return undefined;
  }
}

export async function removeReceipt(id: string) {
  await deleteReceiptLocal(id).catch(() => undefined);
  if (cfg().token && canEdit(cfg().user)) call('POST', { action: 'receipt-delete', id }).catch(() => undefined);
}

/** Background syncing: on launch, after edits, when the app comes back to the foreground, and every minute. */
export function initSync() {
  void checkAvailability().then(() => {
    if (cfg().token) void syncNow();
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  useStore.subscribe((s, prev) => {
    if (s.changeCounter !== prev.changeCounter && cfg().token) {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void syncNow(), 1500);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && cfg().token) void syncNow();
  });
  window.addEventListener('online', () => {
    if (cfg().token) void syncNow();
    else void checkAvailability();
  });
  window.addEventListener('offline', () => {
    if (cfg().token) useSync.setState({ status: 'offline' });
  });
  setInterval(() => {
    if (document.visibilityState === 'visible' && cfg().token && navigator.onLine) void syncNow();
  }, 60_000);
}
