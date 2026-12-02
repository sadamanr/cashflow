import React, { useMemo } from 'react';
import type { CustomCategory, Transaction } from '../types';
import { getCategoryTheme } from '../utils/categories';
import { formatIDR } from '../utils/validation';
import { ExpenseChart } from './ExpenseChart';

interface SummaryViewProps {
  transactions: Transaction[];
  customCategories?: CustomCategory[];
  onGoHome: () => void;
  isDark?: boolean;
}

export function SummaryView({
  transactions,
  customCategories = [],
  onGoHome,
  isDark = false,
}: SummaryViewProps) {
  const {
    totalIncome,
    totalExpense,
    incomeCount,
    expenseCount,
    activeExpenseDays,
    expenseByCategory,
    incomeByCategory,
  } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    let incCount = 0;
    let expCount = 0;
    const expenseDays = new Set<string>();
    const expMap = new Map<string, { amount: number; count: number }>();
    const incMap = new Map<string, { amount: number; count: number }>();

    for (const tx of transactions) {
      if (tx.type === 'income') {
        inc += tx.amount;
        incCount += 1;
        const curr = incMap.get(tx.category) || { amount: 0, count: 0 };
        incMap.set(tx.category, { amount: curr.amount + tx.amount, count: curr.count + 1 });
      } else {
        exp += tx.amount;
        expCount += 1;
        if (tx.date) expenseDays.add(tx.date);
        const curr = expMap.get(tx.category) || { amount: 0, count: 0 };
        expMap.set(tx.category, { amount: curr.amount + tx.amount, count: curr.count + 1 });
      }
    }

    const sortEntries = (m: Map<string, { amount: number; count: number }>) =>
      Array.from(m.entries())
        .map(([category, stats]) => ({
          category,
          amount: stats.amount,
          count: stats.count,
        }))
        .sort((a, b) => b.amount - a.amount);

    return {
      totalIncome: inc,
      totalExpense: exp,
      incomeCount: incCount,
      expenseCount: expCount,
      activeExpenseDays: expenseDays.size,
      expenseByCategory: sortEntries(expMap),
      incomeByCategory: sortEntries(incMap),
    };
  }, [transactions]);

  if (transactions.length === 0) {
    return (
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Ringkasan Belum Tersedia
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Tambahkan transaksi pertama Anda di Beranda agar grafik donat dan rincian kategori muncul di sini.
        </p>
        <button
          type="button"
          onClick={onGoHome}
          className="min-h-[38px] px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap"
        >
          Catat Transaksi Pertama
        </button>
      </section>
    );
  }

  const netCashflow = totalIncome - totalExpense;
  const topExpense = expenseByCategory[0] || null;
  const topExpensePct =
    topExpense && totalExpense > 0
      ? Math.round((topExpense.amount / totalExpense) * 100)
      : 0;
  const savingsPct =
    totalIncome > 0
      ? Math.max(0, Math.round((netCashflow / totalIncome) * 100))
      : 0;
  const avgDailyExpense =
    activeExpenseDays > 0 ? Math.round(totalExpense / activeExpenseDays) : 0;
  const avgPerExpenseTx =
    expenseCount > 0 ? Math.round(totalExpense / expenseCount) : 0;

  return (
    <div className="space-y-4">
      {/* 1. Donut Chart at the Very Top */}
      <ExpenseChart
        transactions={transactions}
        customCategories={customCategories}
        isDark={isDark}
      />

      {/* 2. Compact 4-Metric Insights Strip */}
      <section
        aria-label="Ikhtisar Ringkasan Keuangan"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            Total Aktivitas
          </p>
          <p className="mt-0.5 text-sm sm:text-base font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 truncate">
            {transactions.length} Transaksi
          </p>
          <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400 truncate">
            {incomeCount} masuk · {expenseCount} keluar
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            Pengeluaran Terbesar
          </p>
          <p className="mt-0.5 text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
            {topExpense ? topExpense.category : 'Belum Ada'}
          </p>
          <p className="mt-0.5 text-[11px] font-mono tabular-nums text-rose-700 dark:text-rose-400 truncate">
            {topExpense
              ? `${formatIDR(topExpense.amount)} · ${topExpensePct}%`
              : 'Belum ada transaksi keluar'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            Rata-rata Keluar / Hari
          </p>
          <p className="mt-0.5 text-sm sm:text-base font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 truncate">
            {expenseCount > 0 ? formatIDR(avgDailyExpense) : 'Rp 0'}
          </p>
          <p className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 truncate">
            {expenseCount > 0
              ? `${activeExpenseDays} hari · ${formatIDR(avgPerExpenseTx)}/trx`
              : 'Belum ada transaksi keluar'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            Arus Kas Bersih
          </p>
          <p
            className={`mt-0.5 text-sm sm:text-base font-mono tabular-nums font-semibold truncate ${
              netCashflow >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {netCashflow >= 0 ? '+' : '-'} {formatIDR(Math.abs(netCashflow))}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400 truncate">
            {totalIncome > 0
              ? netCashflow >= 0
                ? `${savingsPct}% pemasukan tersimpan`
                : 'Pengeluaran melebihi pemasukan'
              : 'Belum ada pemasukan tercatat'}
          </p>
        </div>
      </section>

      {/* 3. Side-by-Side Compact Category Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Expense Breakdown */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 bg-gradient-to-r from-rose-50 via-amber-50/50 to-white dark:from-rose-950/40 dark:via-amber-950/20 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-baseline justify-between gap-3">
            <h2 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              Pengeluaran per Kategori
            </h2>
            <span className="text-xs sm:text-sm font-mono tabular-nums font-semibold text-rose-700 dark:text-rose-400 whitespace-nowrap">
              {formatIDR(totalExpense)}
            </span>
          </div>

          <div className="p-4 flex-1">
            {expenseByCategory.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                Belum ada data pengeluaran.
              </p>
            ) : (
              <div className="space-y-2.5">
                {expenseByCategory.map((row) => {
                  const pct =
                    totalExpense > 0 ? Math.round((row.amount / totalExpense) * 100) : 0;
                  const theme = getCategoryTheme(row.category, customCategories);
                  return (
                    <div key={row.category} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className={`font-semibold truncate ${theme.text}`}>
                            {row.category}
                          </span>
                          <span className="font-mono tabular-nums text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                            · {row.count}x
                          </span>
                        </div>
                        <div className="flex items-center gap-2 font-mono tabular-nums text-xs shrink-0">
                          <span className="text-slate-500 dark:text-slate-400">{pct}%</span>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {formatIDR(row.amount)}
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${theme.bar} rounded-full`}
                          style={{ width: `${Math.max(pct, 2)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Income Breakdown */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 bg-gradient-to-r from-emerald-50 via-teal-50/60 to-white dark:from-emerald-950/40 dark:via-teal-950/25 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-baseline justify-between gap-3">
            <h2 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              Pemasukan per Kategori
            </h2>
            <span className="text-xs sm:text-sm font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
              {formatIDR(totalIncome)}
            </span>
          </div>

          <div className="p-4 flex-1">
            {incomeByCategory.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                Belum ada data pemasukan.
              </p>
            ) : (
              <div className="space-y-2.5">
                {incomeByCategory.map((row) => {
                  const pct =
                    totalIncome > 0 ? Math.round((row.amount / totalIncome) * 100) : 0;
                  const theme = getCategoryTheme(row.category, customCategories);
                  return (
                    <div key={row.category} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className={`font-semibold truncate ${theme.text}`}>
                            {row.category}
                          </span>
                          <span className="font-mono tabular-nums text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                            · {row.count}x
                          </span>
                        </div>
                        <div className="flex items-center gap-2 font-mono tabular-nums text-xs shrink-0">
                          <span className="text-slate-500 dark:text-slate-400">{pct}%</span>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {formatIDR(row.amount)}
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${theme.bar} rounded-full`}
                          style={{ width: `${Math.max(pct, 2)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
