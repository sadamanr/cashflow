import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, MessageCircle, Send } from 'lucide-react';
import type { Transaction } from '../types';
import { formatDateShort, formatIDR, getTodayIso } from '../utils/validation';

interface WhatsAppReportPanelProps {
  transactions: Transaction[];
  onGoHome: () => void;
}

type ReportPeriod = 'today' | 'week' | 'month' | 'all';

function normalizeWaPhone(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  return digits;
}

function getPeriodLabel(period: ReportPeriod, todayIso: string): string {
  if (period === 'today') return `Hari Ini (${formatDateShort(todayIso)})`;
  if (period === 'week') return '7 Hari Terakhir';
  if (period === 'month') {
    const [y, m] = todayIso.split('-').map(Number);
    return new Intl.DateTimeFormat('id-ID', {
      month: 'long',
      year: 'numeric',
    }).format(new Date(y, m - 1, 1));
  }
  return 'Semua Transaksi';
}

export function WhatsAppReportPanel({
  transactions,
  onGoHome,
}: WhatsAppReportPanelProps) {
  const todayIso = getTodayIso();
  const [period, setPeriod] = useState<ReportPeriod>('month');
  const [phoneInput, setPhoneInput] = useState<string>('');
  const [includeCategories, setIncludeCategories] = useState<boolean>(true);
  const [includeItems, setIncludeItems] = useState<boolean>(true);
  const [customMessage, setCustomMessage] = useState<string>('');
  const [isEditedManually, setIsEditedManually] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const filteredTransactions = useMemo(() => {
    const todayDate = new Date(`${todayIso}T00:00:00`);
    const weekAgo = new Date(todayDate);
    weekAgo.setDate(weekAgo.getDate() - 6);
    const monthPrefix = todayIso.slice(0, 7);

    return transactions.filter((tx) => {
      if (period === 'today') return tx.date === todayIso;
      if (period === 'month') return tx.date.startsWith(monthPrefix);
      if (period === 'week') {
        const txDate = new Date(`${tx.date}T00:00:00`);
        return txDate >= weekAgo && txDate <= todayDate;
      }
      return true;
    });
  }, [transactions, period, todayIso]);

  const generatedReport = useMemo(() => {
    let income = 0;
    let expense = 0;
    const expenseCats = new Map<string, number>();

    for (const tx of filteredTransactions) {
      if (tx.type === 'income') {
        income += tx.amount;
      } else {
        expense += tx.amount;
        expenseCats.set(tx.category, (expenseCats.get(tx.category) || 0) + tx.amount);
      }
    }

    const net = income - expense;
    const lines: string[] = [
      '*LAPORAN KEUANGAN BUKUKAS*',
      `Periode: ${getPeriodLabel(period, todayIso)}`,
      `Total Transaksi: ${filteredTransactions.length}`,
      '',
      `• Pemasukan: +${formatIDR(income)}`,
      `• Pengeluaran: -${formatIDR(expense)}`,
      `• *Saldo Bersih: ${formatIDR(net)}*`,
    ];

    if (includeCategories && expenseCats.size > 0) {
      lines.push('', '*Ringkasan Pengeluaran:*');
      const sortedCats = Array.from(expenseCats.entries()).sort(
        (a, b) => b[1] - a[1]
      );
      for (const [cat, amt] of sortedCats) {
        lines.push(`- ${cat}: ${formatIDR(amt)}`);
      }
    }

    if (includeItems && filteredTransactions.length > 0) {
      lines.push('', '*Rincian Transaksi:*');
      const limitItems = filteredTransactions.slice(0, 25);
      for (const tx of limitItems) {
        const sign = tx.type === 'income' ? '+' : '-';
        lines.push(
          `${tx.date} | ${tx.title} (${tx.category}): ${sign}${formatIDR(tx.amount)}`
        );
      }
      if (filteredTransactions.length > 25) {
        lines.push(`...dan ${filteredTransactions.length - 25} transaksi lainnya.`);
      }
    }

    return lines.join('\n');
  }, [filteredTransactions, period, todayIso, includeCategories, includeItems]);

  useEffect(() => {
    if (!isEditedManually) {
      setCustomMessage(generatedReport);
    }
  }, [generatedReport, isEditedManually]);

  const messageToSend = isEditedManually ? customMessage : generatedReport;
  const normalizedPhone = normalizeWaPhone(phoneInput);
  const waUrl = normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(messageToSend)}`
    : `https://wa.me/?text=${encodeURIComponent(messageToSend)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageToSend);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  if (transactions.length === 0) {
    return (
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
        <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
          <MessageCircle className="w-6 h-6" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Belum Ada Data untuk Laporan WhatsApp
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          Catat minimal satu transaksi di Beranda terlebih dahulu agar laporan otomatis siap dikirim ke WhatsApp.
        </p>
        <button
          type="button"
          onClick={onGoHome}
          className="min-h-[40px] px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap"
        >
          Ke Beranda
        </button>
      </section>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left Config Column */}
      <section
        aria-label="Pengaturan Laporan WhatsApp"
        className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
      >
        <div>
          <div className="px-6 py-4 bg-gradient-to-r from-emerald-50 via-teal-50 to-sky-50 dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-sky-950/25 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Laporan ke WhatsApp</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Pilih rentang waktu dan sesuaikan tujuan sebelum mengirim ke WhatsApp.
            </p>
          </div>

          <div className="p-6 space-y-5">
            {/* Period Selector */}
            <div>
              <span className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Periode Laporan
              </span>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(
                  [
                    { id: 'today', label: 'Hari Ini' },
                    { id: 'week', label: '7 Hari' },
                    { id: 'month', label: 'Bulan Ini' },
                    { id: 'all', label: 'Semua' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setPeriod(item.id);
                      setIsEditedManually(false);
                    }}
                    className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      period === item.id
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Target WA Number */}
            <div>
              <label
                htmlFor="wa-phone"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Nomor WhatsApp Tujuan (Opsional)
              </label>
              <input
                id="wa-phone"
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Contoh: 081234567890 (kosongkan untuk pilih kontak)"
                className="w-full px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-400 focus:ring-2 focus:ring-emerald-600/15"
              />
              {normalizedPhone && (
                <p className="text-xs font-mono text-emerald-700 dark:text-emerald-400 mt-1">
                  Tujuan: +{normalizedPhone}
                </p>
              )}
            </div>

            {/* Content Options */}
            <div className="space-y-2.5 pt-1">
              <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Detail yang Disertakan
              </span>
              <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeCategories}
                  onChange={(e) => {
                    setIncludeCategories(e.target.checked);
                    setIsEditedManually(false);
                  }}
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <span>Ringkasan pengeluaran per kategori</span>
              </label>
              <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeItems}
                  onChange={(e) => {
                    setIncludeItems(e.target.checked);
                    setIsEditedManually(false);
                  }}
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <span>Daftar rincian transaksi</span>
              </label>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 flex items-center justify-between">
          <span>Transaksi terpilih:</span>
          <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
            {filteredTransactions.length} item
          </span>
        </div>
      </section>

      {/* Right Preview & Send Column */}
      <section
        aria-label="Pratinjau Pesan WhatsApp"
        className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
      >
        <div className="px-6 py-4 bg-gradient-to-r from-indigo-50 via-violet-50 to-white dark:from-indigo-950/40 dark:via-violet-950/30 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Pratinjau Pesan WhatsApp
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Anda dapat mengedit teks laporan secara langsung sebelum dikirim.
            </p>
          </div>
          {isEditedManually && (
            <button
              type="button"
              onClick={() => {
                setIsEditedManually(false);
                setCustomMessage(generatedReport);
              }}
              className="text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:underline whitespace-nowrap shrink-0"
            >
              Reset Format
            </button>
          )}
        </div>

        <div className="p-6 flex-1 flex flex-col gap-4">
          <textarea
            aria-label="Isi pesan laporan WhatsApp"
            rows={12}
            value={messageToSend}
            onChange={(e) => {
              setIsEditedManually(true);
              setCustomMessage(e.target.value);
            }}
            className="w-full flex-1 p-4 text-sm font-mono leading-relaxed text-slate-900 dark:text-slate-100 bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/70 rounded-xl focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-emerald-600 dark:focus:border-emerald-400 focus:ring-2 focus:ring-emerald-600/15 resize-y"
          />

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>Kirim ke WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[44px] px-4 py-2.5 text-sm font-semibold text-indigo-700 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800 rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Tersalin!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Salin Teks</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
