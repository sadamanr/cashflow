import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Lightbulb,
  Plus,
  PlusCircle,
  RotateCcw,
  Settings2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  TRANSACTION_CATEGORIES,
  type CustomCategory,
  type Transaction,
  type TransactionDraft,
  type TransactionType,
} from '../types';
import { getCategoryTheme, suggestCategoryFromTitle } from '../utils/categories';
import {
  BLUEPRINT_CONSTRAINTS,
  formatIDR,
  getTodayIso,
  parseNumericInput,
  sanitizeTransactionDraft,
} from '../utils/validation';

interface QuickEntryFormProps {
  editingTx: Transaction | null;
  prefillDraft: TransactionDraft | null;
  customCategories: CustomCategory[];
  onOpenCategoryManager: () => void;
  onCancelEdit: () => void;
  onSubmit: (draft: TransactionDraft, editingId?: string) => Promise<void>;
  isSaving: boolean;
}

const QUICK_PRESETS = [10000, 25000, 50000, 100000];

export function QuickEntryForm({
  editingTx,
  prefillDraft,
  customCategories,
  onOpenCategoryManager,
  onCancelEdit,
  onSubmit,
  isSaving,
}: QuickEntryFormProps) {
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState<number>(0);
  const [title, setTitle] = useState<string>('');
  const [category, setCategory] = useState<string>('Makan & Minum');
  const [date, setDate] = useState<string>(getTodayIso());
  const [notes, setNotes] = useState<string>('');
  const [source, setSource] = useState<'manual' | 'ai_image' | 'ai_text'>('manual');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [justSavedMsg, setJustSavedMsg] = useState<string>('');
  const [justSavedPulse, setJustSavedPulse] = useState<boolean>(false);
  const [isCategoryManual, setIsCategoryManual] = useState<boolean>(false);

  const availableCategories = useMemo(() => {
    const list: string[] = [...TRANSACTION_CATEGORIES];
    const seen = new Set(list.map((c) => c.toLowerCase()));
    for (const custom of customCategories) {
      const trimmed = custom.name.trim();
      if (trimmed && !seen.has(trimmed.toLowerCase())) {
        seen.add(trimmed.toLowerCase());
        list.push(trimmed);
      }
    }
    if (
      editingTx &&
      editingTx.category &&
      !seen.has(editingTx.category.trim().toLowerCase())
    ) {
      list.push(editingTx.category);
    }
    return list;
  }, [customCategories, editingTx]);

  useEffect(() => {
    const exists = availableCategories.some(
      (c) => c.toLowerCase() === category.trim().toLowerCase()
    );
    if (!exists) {
      setCategory(type === 'income' ? 'Gaji & Bonus' : 'Makan & Minum');
      setIsCategoryManual(false);
    }
  }, [availableCategories, category, type]);

  const categorySuggestion = useMemo(
    () => suggestCategoryFromTitle(title, type, customCategories),
    [title, type, customCategories]
  );

  useEffect(() => {
    if (editingTx) {
      setType(editingTx.type);
      setAmount(editingTx.amount);
      setTitle(editingTx.title);
      setCategory(editingTx.category);
      setDate(editingTx.date);
      setNotes(editingTx.notes || '');
      setSource(editingTx.source);
      setIsCategoryManual(true);
      setErrorMsg('');
    }
  }, [editingTx]);

  useEffect(() => {
    if (prefillDraft) {
      setType(prefillDraft.type);
      setAmount(prefillDraft.amount);
      setTitle(prefillDraft.title);
      setCategory(prefillDraft.category);
      setDate(prefillDraft.date);
      setNotes(prefillDraft.notes);
      setSource(prefillDraft.source);
      setIsCategoryManual(true);
      setErrorMsg('');
    }
  }, [prefillDraft]);

  const resetForm = () => {
    setType('expense');
    setAmount(0);
    setTitle('');
    setCategory('Makan & Minum');
    setDate(getTodayIso());
    setNotes('');
    setSource('manual');
    setIsCategoryManual(false);
    setErrorMsg('');
  };

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    if (!isCategoryManual) {
      const nextSuggestion = suggestCategoryFromTitle(title, nextType, customCategories);
      if (nextSuggestion) {
        setCategory(nextSuggestion.category);
        return;
      }
    }
    if (nextType === 'income' && category === 'Makan & Minum') {
      setCategory('Gaji & Bonus');
    } else if (nextType === 'expense' && category === 'Gaji & Bonus') {
      setCategory('Makan & Minum');
    }
  };

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    if (!isCategoryManual) {
      const suggested = suggestCategoryFromTitle(nextTitle, type, customCategories);
      if (suggested) {
        setCategory(suggested.category);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const validation = sanitizeTransactionDraft({
      type,
      amount,
      title,
      category,
      date,
      notes,
      source,
    });

    if (!validation.valid) {
      setErrorMsg(validation.error || 'Periksa kembali data transaksi Anda.');
      return;
    }

    try {
      await onSubmit(validation.cleaned, editingTx?.id);
      const savedLabel = `${validation.cleaned.title} (${formatIDR(validation.cleaned.amount)})`;
      resetForm();
      if (editingTx) {
        onCancelEdit();
      }
      setJustSavedMsg(`Tersimpan: ${savedLabel}`);
      setJustSavedPulse(true);
      setTimeout(() => setJustSavedPulse(false), 1800);
      setTimeout(() => setJustSavedMsg(''), 3000);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan transaksi.'
      );
    }
  };

  const formattedAmountDisplay =
    amount > 0 ? new Intl.NumberFormat('id-ID').format(amount) : '';

  return (
    <section
      aria-label="Form Input Transaksi Cepat"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between h-full"
    >
      <div>
        <div className="px-6 py-4 bg-gradient-to-r from-emerald-50 via-teal-50 to-sky-50 dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <PlusCircle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {editingTx ? 'Ubah Transaksi' : 'Catat Transaksi Cepat'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Masukkan nominal dan keterangan dalam satu langkah.
              </p>
            </div>
          </div>
          {editingTx && (
            <button
              type="button"
              onClick={() => {
                resetForm();
                onCancelEdit();
              }}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Batal Ubah
            </button>
          )}
        </div>

        <div className="p-6 space-y-5">
          {/* Segmented Type Selector */}
          <div
            role="group"
            aria-label="Jenis Transaksi"
            className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
          >
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`min-h-[40px] px-3 py-2 text-sm font-semibold rounded-md flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                type === 'expense'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Pengeluaran</span>
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`min-h-[40px] px-3 py-2 text-sm font-semibold rounded-md flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                type === 'income'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ArrowDownLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Pemasukan</span>
            </button>
          </div>

          <form id="quick-tx-form" onSubmit={handleSubmit} className="space-y-4">
            {/* Amount Input + Quick Presets */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="tx-amount"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Nominal
                </label>
                {amount > 0 && (
                  <button
                    type="button"
                    onClick={() => setAmount(0)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-300 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono font-semibold text-indigo-700 dark:text-indigo-300 select-none">
                  Rp
                </span>
                <input
                  id="tx-amount"
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={formattedAmountDisplay}
                  onChange={(e) => setAmount(parseNumericInput(e.target.value))}
                  className="w-full pl-11 pr-4 py-3 text-xl font-mono font-semibold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-indigo-50/40 dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 rounded-lg focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-600 dark:focus:border-indigo-400 focus:ring-2 focus:ring-indigo-600/15 transition-colors"
                  required
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                {QUICK_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmount((prev) => prev + preset)}
                    className="px-2.5 py-1.5 text-xs font-mono font-semibold text-indigo-700 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    +{preset / 1000}rb
                  </button>
                ))}
              </div>
            </div>

            {/* Title / Merchant */}
            <div>
              <label
                htmlFor="tx-title"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Keterangan / Merchant
              </label>
              <input
                id="tx-title"
                type="text"
                maxLength={BLUEPRINT_CONSTRAINTS.titleMaxLength}
                placeholder={
                  type === 'expense'
                    ? 'Contoh: Makan siang, Kopi, Belanja Indomaret'
                    : 'Contoh: Gaji bulanan, Transfer klien, Bonus'
                }
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-indigo-600 dark:focus:border-indigo-400 focus:ring-2 focus:ring-indigo-600/15 transition-colors"
                required
              />
            </div>

            {/* Category Quick Grid */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5 min-h-[24px]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                    Kategori
                  </span>
                  <button
                    type="button"
                    onClick={onOpenCategoryManager}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50/80 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 border border-indigo-200/80 dark:border-indigo-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    <Settings2 className="w-3 h-3" aria-hidden="true" />
                    <span>Kelola</span>
                  </button>
                </div>
                {categorySuggestion && (
                  categorySuggestion.category === category && !isCategoryManual ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 dark:text-indigo-300 whitespace-nowrap truncate">
                      <Lightbulb className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Otomatis: {categorySuggestion.category}</span>
                    </span>
                  ) : categorySuggestion.category !== category ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCategory(categorySuggestion.category);
                        setIsCategoryManual(false);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:underline whitespace-nowrap truncate"
                    >
                      <Lightbulb className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Saran: {categorySuggestion.category}</span>
                    </button>
                  ) : null
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {availableCategories.map((cat) => {
                  const active = category === cat;
                  const theme = getCategoryTheme(cat, customCategories);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setCategory(cat);
                        setIsCategoryManual(true);
                      }}
                      className={`min-h-[38px] px-2.5 py-1.5 text-xs font-semibold rounded-lg border text-center truncate transition-colors whitespace-nowrap ${
                        active
                          ? `${theme.activeBg} ${theme.activeBorder} ${theme.activeText}`
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600 hover:text-slate-900 dark:hover:text-white'
                      }`}
                      title={cat}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Date & Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="tx-date"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Tanggal
                </label>
                <input
                  id="tx-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-indigo-600 dark:focus:border-indigo-400 focus:ring-2 focus:ring-indigo-600/15 transition-colors"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="tx-notes"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Catatan (Opsional)
                </label>
                <input
                  id="tx-notes"
                  type="text"
                  maxLength={BLUEPRINT_CONSTRAINTS.notesMaxLength}
                  placeholder="Rincian atau metode bayar"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-indigo-600 dark:focus:border-indigo-400 focus:ring-2 focus:ring-indigo-600/15 transition-colors"
                />
              </div>
            </div>

            {errorMsg && (
              <p
                role="alert"
                className="text-sm text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-lg px-3.5 py-2.5"
              >
                {errorMsg}
              </p>
            )}

            <AnimatePresence>
              {justSavedMsg && (
                <motion.div
                  role="status"
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 24 }}
                  className="text-sm text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-lg px-3.5 py-2.5 flex items-center gap-2.5"
                >
                  <motion.span
                    initial={{ scale: 0, rotate: -45 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 450, damping: 18 }}
                    className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  </motion.span>
                  <span className="truncate font-medium">{justSavedMsg}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </form>
        </div>
      </div>

      <div className="px-6 py-4 bg-slate-50/70 dark:bg-slate-950/40 border-t border-slate-200 dark:border-slate-800">
        <motion.button
          type="submit"
          form="quick-tx-form"
          disabled={isSaving}
          whileTap={{ scale: 0.98 }}
          animate={justSavedPulse ? { scale: [1, 1.02, 1] } : undefined}
          transition={{ duration: 0.28 }}
          className={`w-full min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60 disabled:cursor-not-allowed rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
            justSavedPulse
              ? 'bg-emerald-600 hover:bg-emerald-700'
              : type === 'income'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-indigo-600 hover:bg-indigo-700'
          }`}
        >
          {isSaving ? (
            <span>Menyimpan...</span>
          ) : justSavedPulse ? (
            <>
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                className="inline-flex items-center justify-center"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
              </motion.span>
              <span>Berhasil Disimpan!</span>
            </>
          ) : (
            <>
              {!editingTx && <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />}
              <span>{editingTx ? 'Perbarui Transaksi' : 'Simpan Transaksi'}</span>
            </>
          )}
        </motion.button>
      </div>
    </section>
  );
}
