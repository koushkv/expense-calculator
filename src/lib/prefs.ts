import { create } from 'zustand';
import { KEYS, readJSON, writeJSON } from './storage';
import type { PaymentMethod } from './types';

export type ThemePref = 'system' | 'light' | 'dark';

/** Per-device preferences (not synced): theme and a few "remember my last choice" helpers. */
interface Prefs {
  theme: ThemePref;
  lastCategoryId?: string;
  lastMethod?: PaymentMethod;
  onboarded?: boolean;
}

const initial: Prefs = { theme: 'system', ...readJSON<Prefs>(KEYS.prefs) };

export const usePrefs = create<Prefs>(() => initial);

export function setPrefs(patch: Partial<Prefs>) {
  usePrefs.setState(patch);
  writeJSON(KEYS.prefs, usePrefs.getState());
}

function applyTheme() {
  const pref = usePrefs.getState().theme;
  const dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#171b21' : '#ffffff');
}

export function initTheme() {
  applyTheme();
  usePrefs.subscribe((s, p) => {
    if (s.theme !== p.theme) applyTheme();
  });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
}
