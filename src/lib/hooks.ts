import { useEffect, useMemo, useState } from 'react';
import { useStore } from './store';
import type { Category, Expense, Vendor } from './types';
import { DEFAULT_CATEGORIES, MISC_CATEGORY_ID } from './defaults';

const alive = <T extends { deleted?: boolean }>(list: T[]) => list.filter((x) => !x.deleted);

export function useExpenses(): Expense[] {
  const list = useStore((s) => s.data.expenses);
  return useMemo(() => alive(list), [list]);
}

const DEFAULT_ORDER = new Map(DEFAULT_CATEGORIES.map((c, i) => [c.id, i]));

/** Categories in a stable order on every device: as created, with "Other" always last. */
export function useCategories(): Category[] {
  const list = useStore((s) => s.data.categories);
  return useMemo(
    () =>
      alive(list).sort(
        (a, b) =>
          Number(a.id === MISC_CATEGORY_ID) - Number(b.id === MISC_CATEGORY_ID) ||
          a.createdAt - b.createdAt ||
          (DEFAULT_ORDER.get(a.id) ?? 99) - (DEFAULT_ORDER.get(b.id) ?? 99) ||
          a.name.localeCompare(b.name),
      ),
    [list],
  );
}

export function useVendors(): Vendor[] {
  const list = useStore((s) => s.data.vendors);
  return useMemo(() => alive(list).sort((a, b) => a.name.localeCompare(b.name)), [list]);
}

/** Lookup maps include deleted records so old expenses still show their category / vendor name. */
export function useLookups() {
  const data = useStore((s) => s.data);
  return useMemo(
    () => ({
      category: new Map(data.categories.map((c) => [c.id, c])),
      vendor: new Map(data.vendors.map((v) => [v.id, v])),
    }),
    [data.categories, data.vendors],
  );
}

export function useSettings() {
  return useStore((s) => s.data.settings);
}

export function useCurrency() {
  return useStore((s) => s.data.settings.currency);
}

export function useMediaQuery(query: string): boolean {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setMatch(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [query]);
  return match;
}

export function useDebounced<T>(value: T, ms = 200): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
