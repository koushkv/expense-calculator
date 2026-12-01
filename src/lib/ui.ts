import { create } from 'zustand';

interface UIState {
  /** The add / edit expense sheet. `id` set = editing. */
  editor?: { id?: string; categoryId?: string; key: number };
}

export const useUI = create<UIState>(() => ({}));
let k = 1;

export const openNewExpense = (categoryId?: string) => useUI.setState({ editor: { categoryId, key: k++ } });
export const openEditExpense = (id: string) => useUI.setState({ editor: { id, key: k++ } });
export const closeEditor = () => useUI.setState({ editor: undefined });
