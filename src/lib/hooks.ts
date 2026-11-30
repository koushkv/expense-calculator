import { useEffect, useMemo, useState } from 'react';
import { useStore } from './store';
import type { Category, Expense, Room, Vendor } from './types';

const alive = <T extends { deleted?: boolean }>(list: T[]) => list.filter((x) => !x.deleted);

export function useExpenses(): Expense[] {
  const list = useStore((s) => s.data.expenses);
  return useMemo(() => alive(list), [list]);
}

export function useCategories(): Category[] {
  const list = useStore((s) => s.data.categories);
  return useMemo(() => alive(list), [list]);
}

export function useRooms(): Room[] {
  const list = useStore((s) => s.data.rooms);
  return useMemo(() => alive(list), [list]);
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
      room: new Map(data.rooms.map((r) => [r.id, r])),
      vendor: new Map(data.vendors.map((v) => [v.id, v])),
    }),
    [data.categories, data.rooms, data.vendors],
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
