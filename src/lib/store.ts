import { create } from 'zustand';
import type { AppData, Category, Expense, Payment, PaymentMethod, Room, Settings, Vendor } from './types';
import { emptyData, MISC_CATEGORY_ID } from './defaults';
import { fingerprint, mergeCollection, mergeData, normalizeData } from './merge';
import { uid } from './id';
import { KEYS, readJSON, writeJSON } from './storage';
import { dueOf } from './calc';
import { round2 } from './expr';

export type ExpenseInput = Omit<Expense, 'id' | 'createdAt' | 'updatedAt' | 'deleted'>;

interface State {
  data: AppData;
  /** Increments on every local edit, so the sync engine knows when there is something new to send. */
  changeCounter: number;
  saveError: boolean;

  addExpense(input: ExpenseInput): Expense;
  updateExpense(id: string, patch: Partial<ExpenseInput>): void;
  deleteExpense(id: string): void;
  restoreExpense(id: string): void;
  duplicateExpense(id: string): Expense | undefined;
  addPayment(expenseId: string, p: Omit<Payment, 'id'>): void;
  removePayment(expenseId: string, paymentId: string): void;
  payVendor(vendorId: string, amount: number, date: string, method: PaymentMethod, note?: string): number;

  saveCategory(c: Partial<Category> & { name: string }): Category;
  deleteCategory(id: string, moveTo: string): void;
  saveRoom(r: Partial<Room> & { name: string }): Room;
  deleteRoom(id: string): void;
  saveVendor(v: Partial<Vendor> & { name: string }): Vendor;
  ensureVendor(name: string): string | undefined;
  deleteVendor(id: string): void;

  updateSettings(patch: Partial<Omit<Settings, 'updatedAt'>>): void;
  importData(incoming: AppData, mode: 'merge' | 'replace'): void;
  eraseAll(): void;
  /** Data coming from sync or another tab. Does not count as a local edit. */
  applyExternal(data: AppData): void;
}

function loadInitial(): AppData {
  const raw = readJSON<unknown>(KEYS.data);
  if (!raw) return emptyData();
  try {
    return normalizeData(raw);
  } catch {
    return emptyData();
  }
}

/** Monotonic clock so two edits in the same millisecond still order correctly. */
let lastTs = 0;
export function now(): number {
  const t = Date.now();
  lastTs = t > lastTs ? t : lastTs + 1;
  return lastTs;
}

const clean = <T extends object>(o: T): T => {
  const out = { ...o } as Record<string, unknown>;
  for (const k of Object.keys(out)) {
    if (out[k] === undefined || out[k] === '') delete out[k];
  }
  return out as T;
};

export const useStore = create<State>((set, get) => {
  /** Apply a local edit: bumps the change counter so sync picks it up. */
  const commit = (fn: (d: AppData) => AppData) =>
    set((s) => ({ data: fn(s.data), changeCounter: s.changeCounter + 1 }));

  const patchExpense = (id: string, fn: (e: Expense) => Expense) =>
    commit((d) => ({
      ...d,
      expenses: d.expenses.map((e) => (e.id === id ? { ...fn(e), updatedAt: now() } : e)),
    }));

  return {
    data: loadInitial(),
    changeCounter: 0,
    saveError: false,

    addExpense(input) {
      const t = now();
      const e: Expense = clean({ ...input, id: uid(), createdAt: t, updatedAt: t, amount: round2(input.amount) });
      commit((d) => ({ ...d, expenses: [...d.expenses, e] }));
      return e;
    },

    updateExpense(id, patch) {
      patchExpense(id, (e) => clean({ ...e, ...patch }));
    },

    deleteExpense(id) {
      patchExpense(id, (e) => ({ ...e, deleted: true }));
    },

    restoreExpense(id) {
      patchExpense(id, (e) => {
        const { deleted: _d, ...rest } = e;
        return rest;
      });
    },

    duplicateExpense(id) {
      const src = get().data.expenses.find((e) => e.id === id);
      if (!src) return undefined;
      const { id: _i, createdAt: _c, updatedAt: _u, deleted: _d, receiptIds: _r, ...rest } = src;
      return get().addExpense({
        ...rest,
        payments: src.payments.map((p) => ({ ...p, id: uid() })),
      });
    },

    addPayment(expenseId, p) {
      patchExpense(expenseId, (e) => ({
        ...e,
        payments: [...e.payments, clean({ ...p, id: uid(), amount: round2(p.amount) })],
      }));
    },

    removePayment(expenseId, paymentId) {
      patchExpense(expenseId, (e) => ({ ...e, payments: e.payments.filter((p) => p.id !== paymentId) }));
    },

    payVendor(vendorId, amount, date, method, note) {
      let remaining = round2(amount);
      const open = get()
        .data.expenses.filter((e) => !e.deleted && e.vendorId === vendorId && dueOf(e) > 0)
        .sort((a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date < b.date ? -1 : 1));
      const allocations = new Map<string, number>();
      for (const e of open) {
        if (remaining <= 0) break;
        const part = Math.min(dueOf(e), remaining);
        allocations.set(e.id, part);
        remaining = round2(remaining - part);
      }
      if (allocations.size === 0) return 0;
      const t = now();
      commit((d) => ({
        ...d,
        expenses: d.expenses.map((e) => {
          const part = allocations.get(e.id);
          if (!part) return e;
          return {
            ...e,
            payments: [...e.payments, clean({ id: uid(), date, amount: round2(part), method, note })],
            updatedAt: t,
          };
        }),
      }));
      return round2(amount - remaining);
    },

    saveCategory(c) {
      const t = now();
      const existing = c.id ? get().data.categories.find((x) => x.id === c.id) : undefined;
      const rec: Category = clean({
        icon: 'shapes',
        color: 'slate',
        ...existing,
        ...c,
        name: c.name.trim(),
        id: existing?.id ?? uid(),
        createdAt: existing?.createdAt ?? t,
        updatedAt: t,
      } as Category);
      if (c.budget === undefined || !(c.budget > 0)) delete rec.budget;
      commit((d) => ({ ...d, categories: mergeCollection(d.categories, [rec]) }));
      return rec;
    },

    deleteCategory(id, moveTo) {
      const t = now();
      const target = moveTo && moveTo !== id ? moveTo : MISC_CATEGORY_ID;
      commit((d) => ({
        ...d,
        categories: d.categories.map((c) => (c.id === id ? { ...c, deleted: true, updatedAt: t } : c)),
        expenses: d.expenses.map((e) => (e.categoryId === id && !e.deleted ? { ...e, categoryId: target, updatedAt: t } : e)),
      }));
    },

    saveRoom(r) {
      const t = now();
      const existing = r.id ? get().data.rooms.find((x) => x.id === r.id) : undefined;
      const rec: Room = { ...existing, ...r, name: r.name.trim(), id: existing?.id ?? uid(), createdAt: existing?.createdAt ?? t, updatedAt: t };
      commit((d) => ({ ...d, rooms: mergeCollection(d.rooms, [rec]) }));
      return rec;
    },

    deleteRoom(id) {
      const t = now();
      commit((d) => ({
        ...d,
        rooms: d.rooms.map((r) => (r.id === id ? { ...r, deleted: true, updatedAt: t } : r)),
        expenses: d.expenses.map((e) => {
          if (e.roomId !== id || e.deleted) return e;
          const { roomId: _r, ...rest } = e;
          return { ...rest, updatedAt: t };
        }),
      }));
    },

    saveVendor(v) {
      const t = now();
      const existing = v.id ? get().data.vendors.find((x) => x.id === v.id) : undefined;
      const rec: Vendor = clean({
        ...existing,
        ...v,
        name: v.name.trim(),
        id: existing?.id ?? uid(),
        createdAt: existing?.createdAt ?? t,
        updatedAt: t,
      } as Vendor);
      commit((d) => ({ ...d, vendors: mergeCollection(d.vendors, [rec]) }));
      return rec;
    },

    ensureVendor(name) {
      const n = name.trim();
      if (!n) return undefined;
      const found = get().data.vendors.find((v) => !v.deleted && v.name.trim().toLowerCase() === n.toLowerCase());
      return found ? found.id : get().saveVendor({ name: n }).id;
    },

    deleteVendor(id) {
      const t = now();
      commit((d) => ({
        ...d,
        vendors: d.vendors.map((v) => (v.id === id ? { ...v, deleted: true, updatedAt: t } : v)),
        expenses: d.expenses.map((e) => {
          if (e.vendorId !== id || e.deleted) return e;
          const { vendorId: _v, ...rest } = e;
          return { ...rest, updatedAt: t };
        }),
      }));
    },

    updateSettings(patch) {
      commit((d) => {
        const next = { ...d.settings, ...patch, updatedAt: now() };
        if (!(Number(next.budget) > 0)) delete next.budget;
        if (!next.startDate) delete next.startDate;
        return { ...d, settings: next };
      });
    },

    importData(incoming, mode) {
      if (mode === 'merge') {
        commit((d) => mergeData(d, incoming));
        return;
      }
      // Replace: delete everything that exists now, then add the backup's records as the newest version.
      // Using tombstones (instead of just overwriting) keeps the replacement correct on synced devices.
      const tDel = now();
      const tAdd = now();
      commit((d) => {
        const kill = <T extends { updatedAt: number; deleted?: boolean }>(list: T[]) =>
          list.map((r) => ({ ...r, deleted: true, updatedAt: tDel }));
        const fresh = <T extends { updatedAt: number }>(list: T[]) => list.map((r) => ({ ...r, updatedAt: tAdd }));
        return {
          schema: 1,
          settings: { ...incoming.settings, updatedAt: tAdd },
          expenses: mergeCollection(kill(d.expenses), fresh(incoming.expenses)),
          categories: mergeCollection(kill(d.categories), fresh(incoming.categories)),
          rooms: mergeCollection(kill(d.rooms), fresh(incoming.rooms)),
          vendors: mergeCollection(kill(d.vendors), fresh(incoming.vendors)),
        };
      });
    },

    eraseAll() {
      const t = now();
      const base = emptyData();
      commit((d) => ({
        schema: 1,
        settings: { ...base.settings, currency: d.settings.currency, updatedAt: t },
        expenses: d.expenses.map((e) => (e.deleted ? e : { ...e, deleted: true, updatedAt: t })),
        vendors: d.vendors.map((v) => (v.deleted ? v : { ...v, deleted: true, updatedAt: t })),
        // Categories and rooms go back to the defaults.
        categories: d.categories.map((c) => {
          const def = base.categories.find((b) => b.id === c.id);
          return def ? { ...def, updatedAt: t } : c.deleted ? c : { ...c, deleted: true, updatedAt: t };
        }),
        rooms: d.rooms.map((r) => {
          const def = base.rooms.find((b) => b.id === r.id);
          return def ? { ...def, updatedAt: t } : r.deleted ? r : { ...r, deleted: true, updatedAt: t };
        }),
      }));
    },

    applyExternal(data) {
      set({ data });
    },
  };
});

// ---- Persistence -------------------------------------------------------------------------

let saveTimer: ReturnType<typeof setTimeout> | undefined;
let lastSaved: AppData | undefined;

function flush() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = undefined;
  const { data, saveError } = useStore.getState();
  if (data === lastSaved) return;
  const ok = writeJSON(KEYS.data, data);
  lastSaved = data;
  if (ok === saveError) useStore.setState({ saveError: !ok });
}

export function initPersistence() {
  lastSaved = useStore.getState().data;
  useStore.subscribe((s, prev) => {
    if (s.data !== prev.data) {
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(flush, 120);
    }
  });
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
  });
  // Another tab of the app changed the data: merge it in.
  window.addEventListener('storage', (ev) => {
    if (ev.key !== KEYS.data || !ev.newValue) return;
    try {
      const other = normalizeData(JSON.parse(ev.newValue));
      const current = useStore.getState().data;
      const merged = mergeData(current, other);
      const fp = fingerprint(merged);
      if (fp === fingerprint(current)) return;
      // Storage already holds exactly this, so don't write it back (avoids tabs ping-ponging).
      if (fp === fingerprint(other)) lastSaved = merged;
      useStore.getState().applyExternal(merged);
    } catch {
      /* ignore malformed */
    }
  });
}
