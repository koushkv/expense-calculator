import type { AppData, CollectionKey, Rec, Settings } from './types';
import { emptyData } from './defaults';

export const COLLECTIONS: CollectionKey[] = ['expenses', 'categories', 'rooms', 'vendors'];

/** Deterministic winner: newer `updatedAt` wins; ties are broken by content so every device agrees. */
function pick<T extends { updatedAt: number }>(a: T, b: T): T {
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt ? a : b;
  const ja = JSON.stringify(a);
  const jb = JSON.stringify(b);
  return ja >= jb ? a : b;
}

export function mergeCollection<T extends Rec>(a: T[], b: T[]): T[] {
  const map = new Map<string, T>();
  for (const r of a) map.set(r.id, r);
  for (const r of b) {
    const cur = map.get(r.id);
    map.set(r.id, cur ? pick(cur, r) : r);
  }
  return [...map.values()];
}

export function mergeSettings(a: Settings, b: Settings): Settings {
  return pick(a, b);
}

/** Merge two copies of the data. Commutative and idempotent, so devices converge in any order. */
export function mergeData(a: AppData, b: AppData): AppData {
  return {
    schema: 1,
    settings: mergeSettings(a.settings, b.settings),
    expenses: mergeCollection(a.expenses, b.expenses),
    categories: mergeCollection(a.categories, b.categories),
    rooms: mergeCollection(a.rooms, b.rooms),
    vendors: mergeCollection(a.vendors, b.vendors),
  };
}

/** Cheap fingerprint of the data: equal fingerprints mean nothing needs syncing. */
export function fingerprint(d: AppData): string {
  const parts: string[] = [`s:${d.settings.updatedAt}`];
  for (const key of COLLECTIONS) {
    const items = (d[key] as Rec[]).map((r) => `${r.id}@${r.updatedAt}${r.deleted ? 'x' : ''}`).sort();
    parts.push(`${key}:${items.join(',')}`);
  }
  let h = 2166136261;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${(h >>> 0).toString(36)}-${s.length}`;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Validate and repair data from storage, a backup file, or the server. Throws on unusable input. */
export function normalizeData(input: unknown): AppData {
  if (!isObj(input)) throw new Error('Not a valid data file');
  const base = emptyData();
  const recs = (v: unknown) =>
    Array.isArray(v)
      ? v.filter((r): r is Rec => isObj(r) && typeof r.id === 'string' && r.id.length > 0).map((r) => ({
          ...r,
          createdAt: Number(r.createdAt) || 0,
          updatedAt: Number(r.updatedAt) || 0,
        }))
      : [];

  const settingsIn = isObj(input.settings) ? input.settings : {};
  const settings: Settings = {
    ...base.settings,
    ...settingsIn,
    projectName:
      typeof settingsIn.projectName === 'string' && settingsIn.projectName.trim()
        ? settingsIn.projectName
        : base.settings.projectName,
    currency: typeof settingsIn.currency === 'string' && settingsIn.currency.length === 3 ? settingsIn.currency : base.settings.currency,
    budget: Number(settingsIn.budget) > 0 ? Number(settingsIn.budget) : undefined,
    updatedAt: Number(settingsIn.updatedAt) || 0,
  };

  const expenses = recs(input.expenses).map((r) => {
    const e = r as unknown as Record<string, unknown>;
    return {
      ...e,
      title: typeof e.title === 'string' ? e.title : '',
      amount: Number(e.amount) || 0,
      ...(e.paid !== undefined && e.paid !== null ? { paid: Math.max(0, Number(e.paid) || 0) } : {}),
      date: typeof e.date === 'string' ? e.date : '1970-01-01',
      categoryId: typeof e.categoryId === 'string' ? e.categoryId : 'cat-misc',
      payments: Array.isArray(e.payments)
        ? (e.payments as unknown[]).filter(isObj).map((p) => ({
            ...p,
            id: String(p.id ?? Math.random()),
            amount: Number(p.amount) || 0,
            date: typeof p.date === 'string' ? p.date : String(e.date ?? ''),
            method: typeof p.method === 'string' ? p.method : 'cash',
          }))
        : [],
    };
  }) as unknown as AppData['expenses'];

  const categories = recs(input.categories) as unknown as AppData['categories'];
  const rooms = recs(input.rooms) as unknown as AppData['rooms'];
  const vendors = recs(input.vendors) as unknown as AppData['vendors'];

  return {
    schema: 1,
    settings,
    expenses,
    // Seeded defaults are merged in so they always exist (they lose to any edit or deletion).
    categories: mergeCollection(base.categories, categories),
    rooms: mergeCollection(base.rooms, rooms),
    vendors,
  };
}
