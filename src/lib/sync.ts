/**
 * Optional cloud sync. Each device keeps a full copy of the data and works offline;
 * when connected, changes are merged record-by-record (newest edit wins) and saved to the server.
 */
import { create } from 'zustand';
import { useStore } from './store';
import { fingerprint, mergeData, normalizeData } from './merge';
import { KEYS, readJSON, writeJSON } from './storage';
import type { AppData } from './types';
import {
  blobToDataUrl,
  dataUrlToBlob,
  deleteReceiptLocal,
  getReceiptBlob,
  listPendingUploads,
  markUploaded,
  storeReceiptBlob,
} from './receipts';

interface SyncConfig {
  passcode?: string;
  lastRev?: string;
  lastFingerprint?: string;
  lastSyncAt?: number;
}

export type SyncStatus = 'checking' | 'unavailable' | 'disconnected' | 'idle' | 'syncing' | 'offline' | 'error' | 'unauthorized';

interface SyncState {
  /** Is sync set up on the server (env vars present)? */
  available: boolean | null;
  connected: boolean;
  status: SyncStatus;
  lastSyncAt?: number;
  error?: string;
}

const cfg = (): SyncConfig => readJSON<SyncConfig>(KEYS.sync) ?? {};
const saveCfg = (patch: Partial<SyncConfig>) => writeJSON(KEYS.sync, { ...cfg(), ...patch });

export const useSync = create<SyncState>(() => ({
  available: null,
  connected: Boolean(cfg().passcode),
  status: 'checking',
  lastSyncAt: cfg().lastSyncAt,
}));

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(method: 'GET' | 'POST', body?: unknown, passcode = cfg().passcode): Promise<T> {
  const res = await fetch('/api/sync', {
    method,
    headers: {
      ...(passcode ? { Authorization: `Bearer ${passcode}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const type = res.headers.get('content-type') || '';
  if (!type.includes('application/json')) throw new HttpError(404, 'Sync is not available on this site.');
  const json = (await res.json()) as T & { error?: string };
  if (!res.ok && res.status !== 409) throw new HttpError(res.status, json.error || `Error ${res.status}`);
  return json;
}

export async function checkAvailability(): Promise<boolean> {
  try {
    const r = await call<{ configured?: boolean }>('GET', undefined, '');
    const available = Boolean(r.configured);
    useSync.setState((s) => ({
      available,
      status: !available ? 'unavailable' : s.connected ? (s.status === 'checking' ? 'idle' : s.status) : 'disconnected',
    }));
    return available;
  } catch {
    useSync.setState((s) => ({
      available: s.connected ? s.available : false,
      status: s.connected ? (navigator.onLine ? 'error' : 'offline') : 'unavailable',
    }));
    return false;
  }
}

/** Verify a passcode, remember it and run the first sync. */
export async function connect(passcode: string): Promise<{ ok: boolean; error?: string }> {
  const code = passcode.trim();
  if (!code) return { ok: false, error: 'Enter the passcode.' };
  try {
    await call('GET', undefined, code);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Could not connect.' };
  }
  writeJSON(KEYS.sync, { passcode: code } satisfies SyncConfig);
  useSync.setState({ connected: true, available: true, status: 'idle', error: undefined });
  await syncNow();
  return { ok: useSync.getState().status !== 'error', error: useSync.getState().error };
}

export function disconnect() {
  writeJSON(KEYS.sync, {});
  useSync.setState({ connected: false, status: useSync.getState().available ? 'disconnected' : 'unavailable', lastSyncAt: undefined, error: undefined });
}

let running: Promise<void> | null = null;
let again = false;

export function syncNow(): Promise<void> {
  if (!cfg().passcode) return Promise.resolve();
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

      // Fast path: nothing changed here since the last sync — just check whether the server changed.
      if (c.lastRev && c.lastFingerprint === localFp) {
        const { rev } = await call<{ rev: string }>('GET');
        if (rev === c.lastRev) break;
      }

      const pulled = await call<{ doc: unknown; rev: string }>('POST', { action: 'pull' });
      const remote: AppData | null = pulled.doc ? normalizeData(pulled.doc) : null;
      const merged = remote ? mergeData(local, remote) : local;

      // Bring the server's changes into this device (keeping anything edited while we were waiting).
      const current = store().data;
      const combined = mergeData(current, merged);
      if (fingerprint(combined) !== fingerprint(current)) store().applyExternal(combined);

      let rev = pulled.rev;
      if (!remote || fingerprint(merged) !== fingerprint(remote)) {
        const pushed = await call<{ ok: boolean; rev: string }>('POST', { action: 'push', baseRev: pulled.rev, doc: merged });
        if (!pushed.ok) continue; // Someone else saved first: pull again and re-merge.
        rev = pushed.rev;
      }
      const at = Date.now();
      saveCfg({ lastRev: rev, lastFingerprint: fingerprint(merged), lastSyncAt: at });
      useSync.setState({ lastSyncAt: at });
      if (fingerprint(store().data) !== fingerprint(merged)) again = true;
      break;
    }
    await syncReceipts();
    useSync.setState({ status: 'idle', available: true });
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      useSync.setState({ status: 'unauthorized', error: 'The passcode was changed. Please connect again.' });
    } else if (!navigator.onLine) {
      useSync.setState({ status: 'offline' });
    } else {
      useSync.setState({ status: 'error', error: e instanceof Error ? e.message : 'Sync failed.' });
    }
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

/** Get a photo, downloading it from the cloud if this device doesn't have it yet. */
export async function loadReceipt(id: string): Promise<Blob | undefined> {
  const local = await getReceiptBlob(id).catch(() => undefined);
  if (local) return local;
  if (!cfg().passcode) return undefined;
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
  if (cfg().passcode) call('POST', { action: 'receipt-delete', id }).catch(() => undefined);
}

/** Start background syncing: on launch, after edits, when the app comes back to the foreground, and every minute. */
export function initSync() {
  void checkAvailability().then((ok) => {
    if (ok && cfg().passcode) void syncNow();
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  useStore.subscribe((s, prev) => {
    if (s.changeCounter !== prev.changeCounter && cfg().passcode) {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void syncNow(), 1500);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && cfg().passcode) void syncNow();
  });
  window.addEventListener('online', () => {
    if (cfg().passcode) void syncNow();
  });
  window.addEventListener('offline', () => {
    if (cfg().passcode) useSync.setState({ status: 'offline' });
  });
  setInterval(() => {
    if (document.visibilityState === 'visible' && cfg().passcode && navigator.onLine) void syncNow();
  }, 60_000);
}
