import React, { useMemo, useState } from 'react';
import { Calendar, Download, MessageCircle, Pencil, RotateCcw, Search, Settings2, Trash2 } from 'lucide-react';
import { TRANSACTION_CATEGORIES, type CustomCategory, type Transaction } from '../types';
import { getCategoryTheme } from '../utils/categories';
import { formatDateShort, formatIDR, getTodayIso } from '../utils/validation';

interface TransactionTableProps {
  transactions: Transaction[];
  customCategories?: CustomCategory[];
  isLoading: boolean;
  compact?: boolean;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => Promise<void>;
  onViewAll?: () => void;
  onOpenWhatsApp?: () => void;
  onOpenCategoryManager?: () => void;
}

function getSourceLabel(source: Transaction['source']): string {
  if (source === 'ai_image') return 'Scan Foto AI';
  if (source === 'ai_text') return 'Scan Teks AI';
  return 'Input Manual';
}

function getOffsetIsoDate(daysAgo: number): string {
  const now = new Date();
  now.setDate(now.getDate() - daysAgo);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function TransactionTable({
  transactions,
  customCategories = [],
  isLoading,
  compact = false,
  onEdit,
  onDelete,
  onViewAll,
  onOpenWhatsApp,
  onOpenCategoryManager,
}: TransactionTableProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filterCategories = useMemo(() => {
    const list: string[] = [...TRANSACTION_CATEGORIES];
    const seen = new Set(list.map((c) => c.toLowerCase()));
    for (const custom of customCategories) {
      const trimmed = custom.name.trim();
      if (trimmed && !seen.has(trimmed.toLowerCase())) {
        seen.add(trimmed.toLowerCase());
        list.push(trimmed);
      }
    }
    for (const tx of transactions) {
      const trimmed = tx.category.trim();
      if (trimmed && !seen.has(trimmed.toLowerCase())) {
        seen.add(trimmed.toLowerCase());
        list.push(trimmed);
      }
    }
    return list;
  }, [customCategories, transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
      if (!compact && startDate && tx.date < startDate) return false;
      if (!compact && endDate && tx.date > endDate) return false;
      if (q) {
        const hay = `${tx.title} ${tx.category} ${tx.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, search, typeFilter, categoryFilter, startDate, endDate, compact]);

  const filteredSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return { income, expense };
  }, [filtered]);

  const visibleRows = compact ? filtered.slice(0, 8) : filtered;
  const hasDateFilter = Boolean(startDate || endDate);

  const applyDatePreset = (preset: 'today' | 'week' | 'month') => {
    const today = getTodayIso();
    if (preset === 'today') {
      setStartDate(today);
      setEndDate(today);
    } else if (preset === 'week') {
      setStartDate(getOffsetIsoDate(6));
      setEndDate(today);
    } else {
      setStartDate(`${today.slice(0, 7)}-01`);
      setEndDate(today);
    }
  };

  const handleExportCsv = () => {
    const headers = ['Tanggal', 'Jenis', 'Keterangan', 'Kategori', 'Nominal (IDR)', 'Catatan', 'Sumber'];
    const rows = filtered.map((tx) => [
      tx.date,
      tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
      `"${tx.title.replace(/"/g, '""')}"`,
      `"${tx.category.replace(/"/g, '""')}"`,
      String(tx.amount),
      `"${(tx.notes || '').replace(/"/g, '""')}"`,
      getSourceLabel(tx.source),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bukukas-transaksi-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteClick = async (tx: Transaction) => {
    setDeletingId(tx.id);
    try {
      await onDelete(tx);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      aria-label={compact ? 'Transaksi Terbaru' : 'Riwayat Transaksi'}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
    >
      {/* Header & Controls */}
      <div className="p-5 bg-gradient-to-r from-slate-50 via-white to-indigo-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30 border-b border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {compact ? 'Transaksi Terbaru' : 'Semua Riwayat Transaksi'}
            </h2>
            <span className="text-xs font-mono font-medium text-indigo-700 dark:text-indigo-300">
              {filtered.length} catatan
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search */}
            <div className="relative flex-1 sm:flex-initial min-w-[200px]">
              <Search
                className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari transaksi..."
                aria-label="Cari transaksi"
                className="w-full pl-9 pr-3 py-1.5 min-h-[38px] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-indigo-600 dark:focus:border-indigo-400"
              />
            </div>

            {/* Type Filter */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'expense', label: 'Keluar' },
                  { id: 'income', label: 'Masuk' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    typeFilter === tab.id
                      ? tab.id === 'expense'
                        ? 'bg-rose-600 text-white'
                        : tab.id === 'income'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-indigo-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {!compact && (
              <>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label="Filter kategori"
                  className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  <option value="all">Semua Kategori</option>
                  {filterCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                {onOpenCategoryManager && (
                  <button
                    type="button"
                    onClick={onOpenCategoryManager}
                    className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Settings2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                    <span>Kategori</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={filtered.length === 0}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 disabled:opacity-50 rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unduh CSV</span>
                </button>
              </>
            )}

            {onOpenWhatsApp && transactions.length > 0 && (
              <button
                type="button"
                onClick={onOpenWhatsApp}
                title="Kirim laporan ke WhatsApp"
                aria-label="Kirim laporan ke WhatsApp"
                className="min-h-[32px] px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/40 rounded-lg inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-3 h-3" aria-hidden="true" />
                <span>WA</span>
              </button>
            )}

            {compact && onViewAll && transactions.length > 8 && (
              <button
                type="button"
                onClick={onViewAll}
                className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:text-indigo-800 dark:hover:text-indigo-200 hover:underline whitespace-nowrap shrink-0"
              >
                Lihat Semua
              </button>
            )}
          </div>
        </div>

        {/* Date Range Filter Row (Full History View) */}
        {!compact && (
          <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                <Calendar className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                <span>Rentang Tanggal:</span>
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                  <span>Dari</span>
                  <input
                    type="date"
                    value={startDate}
                    max={endDate || undefined}
                    onChange={(e) => setStartDate(e.target.value)}
                    aria-label="Tanggal mulai"
                    className="min-h-[36px] px-2.5 py-1 text-xs font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-indigo-600 dark:focus:border-indigo-400"
                  />
                </label>

                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                  <span>Sampai</span>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate || undefined}
                    onChange={(e) => setEndDate(e.target.value)}
                    aria-label="Tanggal akhir"
                    className="min-h-[36px] px-2.5 py-1 text-xs font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-indigo-600 dark:focus:border-indigo-400"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applyDatePreset('today')}
                  className="min-h-[32px] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 rounded-md transition-colors whitespace-nowrap"
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={() => applyDatePreset('week')}
                  className="min-h-[32px] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 rounded-md transition-colors whitespace-nowrap"
                >
                  7 Hari
                </button>
                <button
                  type="button"
                  onClick={() => applyDatePreset('month')}
                  className="min-h-[32px] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 rounded-md transition-colors whitespace-nowrap"
                >
                  Bulan Ini
                </button>
                {hasDateFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setStartDate('');
                      setEndDate('');
                    }}
                    className="min-h-[32px] px-2.5 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/50 rounded-md inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            {filtered.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                  Masuk: + {formatIDR(filteredSummary.income)}
                </span>
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">|</span>
                <span className="text-rose-700 dark:text-rose-400 font-semibold">
                  Keluar: - {formatIDR(filteredSummary.expense)}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Table Content */}
      {isLoading ? (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {[1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="px-5 py-3.5 flex items-center justify-between gap-4 animate-pulse"
            >
              <div className="space-y-1.5 flex-1">
                <div className="h-4 w-48 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-3 w-32 bg-slate-100 dark:bg-slate-800/60 rounded" />
              </div>
              <div className="h-4 w-24 bg-slate-200 dark:bg-slate-800 rounded" />
            </div>
          ))}
        </div>
      ) : visibleRows.length === 0 ? (
        <div className="px-6 py-12 text-center space-y-2">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            {transactions.length === 0
              ? 'Belum ada transaksi tercatat'
              : 'Tidak ada transaksi yang sesuai filter'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {transactions.length === 0
              ? 'Gunakan form Catat Transaksi Cepat atau unggah foto struk di panel Scan AI di atas untuk memulai.'
              : 'Coba ubah rentang tanggal, kata kunci pencarian, atau filter jenis transaksi lain.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-5 font-medium">Tanggal</th>
                <th className="py-2.5 px-4 font-medium">Keterangan & Detail</th>
                <th className="py-2.5 px-4 font-medium text-right">Nominal</th>
                <th className="py-2.5 px-5 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {visibleRows.map((tx) => {
                const catTheme = getCategoryTheme(tx.category, customCategories);
                return (
                  <tr
                    key={tx.id}
                    className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/60 transition-colors"
                  >
                    <td className="py-3 px-5 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateShort(tx.date)}
                    </td>
                    <td className="py-3 px-4 min-w-[220px]">
                      <div className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-md">
                        {tx.title}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        <span className={`font-medium ${catTheme.text}`}>
                          {tx.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{getSourceLabel(tx.source)}</span>
                        {tx.notes && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate max-w-xs">{tx.notes}</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td
                      className={`py-3 px-4 font-mono font-semibold text-right whitespace-nowrap ${
                        tx.type === 'income'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'} {formatIDR(tx.amount)}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(tx)}
                          aria-label={`Ubah ${tx.title}`}
                          className="p-2 text-slate-500 dark:text-slate-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-md transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(tx)}
                          disabled={deletingId === tx.id}
                          aria-label={`Hapus ${tx.title}`}
                          className="p-2 text-slate-500 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 disabled:opacity-40 rounded-md transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
