import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Tag, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CATEGORY_COLOR_KEYS,
  TRANSACTION_CATEGORIES,
  type CategoryColorKey,
  type CustomCategory,
  type Transaction,
} from '../types';
import { CATEGORY_COLOR_PALETTE } from '../utils/categories';
import { BLUEPRINT_CONSTRAINTS } from '../utils/validation';

interface CategoryManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  customCategories: CustomCategory[];
  transactions: Transaction[];
  onAddCategory: (name: string, colorKey: CategoryColorKey) => Promise<CustomCategory>;
  onDeleteCategory: (category: CustomCategory) => Promise<void>;
  onCategoryAdded?: (name: string) => void;
}

export function CategoryManagerModal({
  isOpen,
  onClose,
  customCategories,
  transactions,
  onAddCategory,
  onDeleteCategory,
  onCategoryAdded,
}: CategoryManagerModalProps) {
  const [name, setName] = useState('');
  const [colorKey, setColorKey] = useState<CategoryColorKey>('cyan');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const usageCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      const key = tx.category.trim().toLowerCase();
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }, [transactions]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmed = name.trim().slice(0, BLUEPRINT_CONSTRAINTS.categoryMaxLength);
    if (!trimmed) {
      setErrorMsg('Nama kategori wajib diisi.');
      return;
    }

    const normalized = trimmed.toLowerCase();
    const existsInDefaults = TRANSACTION_CATEGORIES.some(
      (c) => c.toLowerCase() === normalized
    );
    const existsInCustom = customCategories.some(
      (c) => c.name.trim().toLowerCase() === normalized
    );

    if (existsInDefaults || existsInCustom) {
      setErrorMsg(`Kategori "${trimmed}" sudah tersedia.`);
      return;
    }

    setIsSaving(true);
    try {
      const created = await onAddCategory(trimmed, colorKey);
      setName('');
      onCategoryAdded?.(created.name);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menambahkan kategori.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (cat: CustomCategory) => {
    setErrorMsg('');
    setDeletingId(cat.id);
    try {
      await onDeleteCategory(cat);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menghapus kategori.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="category-manager-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs"
          />

          {/* Dialog Panel */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[85vh]"
          >
            {/* Header */}
            <div className="px-5 py-3.5 bg-gradient-to-r from-indigo-50 via-sky-50 to-white dark:from-indigo-950/40 dark:via-slate-900 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                  <Tag className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="category-manager-title"
                    className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate"
                  >
                    Kelola Kategori Transaksi
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                    Tambah atau hapus kategori kustom sesuai kebutuhan Anda
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup pengelola kategori"
                className="w-8 h-8 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto space-y-5">
              {/* Add Category Form */}
              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label
                    htmlFor="new-category-name"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Nama Kategori Baru
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="new-category-name"
                      type="text"
                      maxLength={BLUEPRINT_CONSTRAINTS.categoryMaxLength}
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="Contoh: Investasi, Pendidikan, Bisnis"
                      className="flex-1 min-w-0 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-indigo-600 dark:focus:border-indigo-400 focus:ring-2 focus:ring-indigo-600/15"
                    />
                    <button
                      type="submit"
                      disabled={isSaving || !name.trim()}
                      className="min-h-[38px] px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isSaving ? 'Menambah...' : 'Tambah'}</span>
                    </button>
                  </div>
                </div>

                {/* Color Palette Picker */}
                <div>
                  <span className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    Pilih Warna Kategori
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {CATEGORY_COLOR_KEYS.map((key) => {
                      const opt = CATEGORY_COLOR_PALETTE[key];
                      const selected = colorKey === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setColorKey(key)}
                          title={opt.label}
                          aria-label={`Pilih warna ${opt.label}`}
                          aria-pressed={selected}
                          className={`w-7 h-7 rounded-lg ${opt.swatch} flex items-center justify-center text-white transition-transform ${
                            selected
                              ? 'ring-2 ring-offset-2 ring-indigo-600 dark:ring-indigo-400 dark:ring-offset-slate-900 scale-105'
                              : 'opacity-80 hover:opacity-100'
                          }`}
                        >
                          {selected && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {errorMsg && (
                  <p
                    role="alert"
                    className="text-xs text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2"
                  >
                    {errorMsg}
                  </p>
                )}
              </form>

              {/* Custom Categories List */}
              <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Kategori Anda ({customCategories.length})
                  </h3>
                </div>

                {customCategories.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                    Belum ada kategori kustom. Tambahkan kategori baru di atas agar langsung tersedia saat mencatat transaksi.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    {customCategories.map((cat) => {
                      const palette = CATEGORY_COLOR_PALETTE[cat.colorKey] || CATEGORY_COLOR_PALETTE.indigo;
                      const txCount = usageCounts.get(cat.name.trim().toLowerCase()) || 0;
                      return (
                        <div
                          key={cat.id}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white dark:bg-slate-900"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-3 h-3 rounded-xs shrink-0 ${palette.swatch}`}
                              aria-hidden="true"
                            />
                            <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                              {cat.name}
                            </span>
                            <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                              · {txCount} transaksi
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDelete(cat)}
                            disabled={deletingId === cat.id}
                            aria-label={`Hapus kategori ${cat.name}`}
                            title="Hapus kategori"
                            className="min-h-[32px] px-2.5 py-1 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 disabled:opacity-40 rounded-lg inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Default Categories Reference */}
              <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Kategori Default ({TRANSACTION_CATEGORIES.length})
                </h3>
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  {TRANSACTION_CATEGORIES.map((defCat) => {
                    const palette = CATEGORY_COLOR_PALETTE[
                      defCat === 'Makan & Minum'
                        ? 'amber'
                        : defCat === 'Transportasi'
                          ? 'sky'
                          : defCat === 'Belanja'
                            ? 'violet'
                            : defCat === 'Tagihan'
                              ? 'rose'
                              : defCat === 'Kesehatan'
                                ? 'teal'
                                : defCat === 'Hiburan'
                                  ? 'fuchsia'
                                  : defCat === 'Gaji & Bonus'
                                    ? 'emerald'
                                    : 'indigo'
                    ];
                    return (
                      <div
                        key={defCat}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-800 flex items-center gap-2 min-w-0"
                      >
                        <span
                          className={`w-2.5 h-2.5 rounded-xs shrink-0 ${palette.swatch}`}
                          aria-hidden="true"
                        />
                        <span className="text-slate-700 dark:text-slate-300 truncate">
                          {defCat}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/40 border-t border-slate-200 dark:border-slate-800 flex justify-end shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] px-4 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
              >
                Selesai
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
