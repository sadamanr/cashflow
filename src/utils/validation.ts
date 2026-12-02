import type { TransactionDraft } from '../types';

export const BLUEPRINT_CONSTRAINTS = {
  userIdMaxLength: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  titleMinLength: 1,
  titleMaxLength: 140,
  categoryMinLength: 1,
  categoryMaxLength: 60,
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  notesMaxLength: 500,
  maxAmount: 100000000000,
} as const;

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function sanitizeTransactionDraft(draft: TransactionDraft): {
  valid: boolean;
  error?: string;
  cleaned: TransactionDraft;
} {
  const type = draft.type === 'income' ? 'income' : 'expense';
  const amount = Math.round(Number(draft.amount));
  const title = draft.title.trim().slice(0, BLUEPRINT_CONSTRAINTS.titleMaxLength);
  const category = draft.category.trim().slice(0, BLUEPRINT_CONSTRAINTS.categoryMaxLength) || 'Lainnya';
  const date = BLUEPRINT_CONSTRAINTS.datePattern.test(draft.date.trim())
    ? draft.date.trim()
    : getTodayIso();
  const notes = (draft.notes || '').trim().slice(0, BLUEPRINT_CONSTRAINTS.notesMaxLength);
  const source =
    draft.source === 'ai_image' || draft.source === 'ai_text' ? draft.source : 'manual';

  if (!Number.isFinite(amount) || amount <= 0 || amount > BLUEPRINT_CONSTRAINTS.maxAmount) {
    return {
      valid: false,
      error: 'Nominal transaksi harus lebih dari Rp 0 dan maksimal Rp 100 miliar.',
      cleaned: { type, amount: 0, title, category, date, notes, source },
    };
  }

  if (title.length < BLUEPRINT_CONSTRAINTS.titleMinLength) {
    return {
      valid: false,
      error: 'Keterangan transaksi wajib diisi.',
      cleaned: { type, amount, title, category, date, notes, source },
    };
  }

  return {
    valid: true,
    cleaned: { type, amount, title, category, date, notes, source },
  };
}

export function formatIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateShort(isoDate: string): string {
  if (!BLUEPRINT_CONSTRAINTS.datePattern.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dateObj);
}

export function parseNumericInput(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return 0;
  return Number(digits);
}
