export type TransactionType = 'expense' | 'income';

export type TransactionSource = 'manual' | 'ai_image' | 'ai_text';

export const TRANSACTION_CATEGORIES = [
  'Makan & Minum',
  'Transportasi',
  'Belanja',
  'Tagihan',
  'Kesehatan',
  'Hiburan',
  'Gaji & Bonus',
  'Lainnya',
] as const;

export type TransactionCategory = (typeof TRANSACTION_CATEGORIES)[number];

export const CATEGORY_COLOR_KEYS = [
  'amber',
  'sky',
  'violet',
  'rose',
  'teal',
  'fuchsia',
  'emerald',
  'indigo',
  'orange',
  'cyan',
] as const;

export type CategoryColorKey = (typeof CATEGORY_COLOR_KEYS)[number];

export interface CustomCategory {
  id: string;
  userId: string;
  name: string;
  colorKey: CategoryColorKey;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Transaction {
  id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  title: string;
  category: string;
  date: string; // YYYY-MM-DD
  notes?: string;
  source: TransactionSource;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface TransactionDraft {
  type: TransactionType;
  amount: number;
  title: string;
  category: string;
  date: string;
  notes: string;
  source: TransactionSource;
}

export interface BudgetSetting {
  monthlyLimit: number;
  warningThreshold: number;
}
