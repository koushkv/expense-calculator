import { create } from 'zustand';
import type { ExpenseInput } from './store';

interface UIState {
  editor?: { id?: string; defaults?: Partial<ExpenseInput> & { vendorName?: string }; key: number };
  detailId?: string;
  payment?: { expenseId?: string; vendorId?: string; key: number };
  vendorEditor?: { id?: string; key: number };
}

export const useUI = create<UIState>(() => ({}));
let k = 1;

export const openNewExpense = (defaults?: Partial<ExpenseInput> & { vendorName?: string }) =>
  useUI.setState({ editor: { defaults, key: k++ } });
export const openEditExpense = (id: string) => useUI.setState({ editor: { id, key: k++ } });
export const closeEditor = () => useUI.setState({ editor: undefined });
export const openExpense = (id: string) => useUI.setState({ detailId: id });
export const closeExpense = () => useUI.setState({ detailId: undefined });
export const openPayment = (target: { expenseId?: string; vendorId?: string }) => useUI.setState({ payment: { ...target, key: k++ } });
export const closePayment = () => useUI.setState({ payment: undefined });
export const openVendorEditor = (id?: string) => useUI.setState({ vendorEditor: { id, key: k++ } });
export const closeVendorEditor = () => useUI.setState({ vendorEditor: undefined });
