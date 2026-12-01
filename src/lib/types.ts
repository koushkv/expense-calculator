export type ID = string;

/** Every synced record carries these fields. `updatedAt` decides which copy wins when merging. */
export interface Rec {
  id: ID;
  createdAt: number;
  updatedAt: number;
  /** Soft-delete marker (tombstone) so deletions also sync across devices. */
  deleted?: boolean;
}

export type PaymentMethod = 'cash' | 'upi' | 'bank' | 'card' | 'cheque' | 'other';

export interface Payment {
  id: ID;
  /** YYYY-MM-DD */
  date: string;
  amount: number;
  method: PaymentMethod;
  note?: string;
}

export interface Expense extends Rec {
  /** YYYY-MM-DD */
  date: string;
  title: string;
  /** Total cost of this expense. */
  amount: number;
  categoryId: ID;
  roomId?: ID;
  vendorId?: ID;
  quantity?: number;
  unit?: string;
  rate?: number;
  notes?: string;
  receiptIds?: ID[];
  /** Name of the person who entered it (when using accounts). */
  addedBy?: string;
  /**
   * How much of `amount` has been paid so far. 0 = to be paid, between = partly paid, amount = paid.
   * Missing on older entries: then the legacy `payments` decide, and an entry with none counts as paid.
   */
  paid?: number;
  /** Older payment records (kept so earlier data stays readable). */
  payments: Payment[];
}

export type ColorKey =
  | 'blue'
  | 'orange'
  | 'teal'
  | 'amber'
  | 'pink'
  | 'green'
  | 'violet'
  | 'red'
  | 'cyan'
  | 'slate'
  | 'lime'
  | 'indigo';

export interface Category extends Rec {
  name: string;
  icon: string;
  color: ColorKey;
  budget?: number;
}

export interface Room extends Rec {
  name: string;
}

export interface Vendor extends Rec {
  name: string;
  phone?: string;
  role?: string;
  notes?: string;
}

export interface Settings {
  projectName: string;
  currency: string;
  budget?: number;
  startDate?: string;
  updatedAt: number;
}

export interface AppData {
  schema: 1;
  settings: Settings;
  expenses: Expense[];
  categories: Category[];
  rooms: Room[];
  vendors: Vendor[];
}

export type CollectionKey = 'expenses' | 'categories' | 'rooms' | 'vendors';

export type PaymentStatus = 'paid' | 'partial' | 'unpaid';
