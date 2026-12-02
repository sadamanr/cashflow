import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, PieChart as PieChartIcon } from 'lucide-react';
import type { CustomCategory, Transaction, TransactionType } from '../types';
import { getCategoryTheme } from '../utils/categories';
import { formatIDR } from '../utils/validation';

interface ExpenseChartProps {
  transactions: Transaction[];
  customCategories?: CustomCategory[];
  isDark?: boolean;
}

type ChartScope = 'all' | 'expense' | 'income';

interface ChartDatum {
  key: string;
  label: string;
  category: string;
  txType?: TransactionType;
  amount: number;
  count: number;
  percentage: number;
  color: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: ChartDatum;
  }>;
}

const SLICE_FALLBACK_COLORS = [
  '#6366f1',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#8b5cf6',
  '#14b8a6',
  '#f97316',
  '#06b6d4',
  '#d946ef',
];

function CustomChartTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 shadow-sm text-xs space-y-1">
      <div className="flex items-center gap-2">
        <span
          className="w-2.5 h-2.5 rounded-xs shrink-0"
          style={{ backgroundColor: item.color }}
        />
        <span className="font-semibold text-slate-900 dark:text-slate-100">{item.label}</span>
        {item.txType && (
          <span
            className={`text-[10px] font-semibold ${
              item.txType === 'income'
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            ({item.txType === 'income' ? 'Masuk' : 'Keluar'})
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
        <span className="text-slate-600 dark:text-slate-400">{item.percentage.toFixed(1)}%</span>
        <span className="font-semibold text-slate-900 dark:text-slate-100">
          {formatIDR(item.amount)}
        </span>
      </div>
    </div>
  );
}

export function ExpenseChart({
  transactions,
  customCategories = [],
  isDark = false,
}: ExpenseChartProps) {
  const [chartType, setChartType] = useState<'donut' | 'bar'>('donut');
  const [scope, setScope] = useState<ChartScope>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const scopedTransactions = useMemo(() => {
    if (scope === 'all') return transactions;
    return transactions.filter((tx) => tx.type === scope);
  }, [transactions, scope]);

  const availableCategories = useMemo(() => {
    const totals = new Map<string, number>();
    for (const tx of scopedTransactions) {
      totals.set(tx.category, (totals.get(tx.category) || 0) + tx.amount);
    }
    return Array.from(totals.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([cat]) => cat);
  }, [scopedTransactions]);

  useEffect(() => {
    if (
      selectedCategory !== 'all' &&
      !availableCategories.includes(selectedCategory)
    ) {
      setSelectedCategory('all');
    }
  }, [availableCategories, selectedCategory]);

  const { chartData, totalAmount } = useMemo(() => {
    if (scopedTransactions.length === 0) {
      return { chartData: [] as ChartDatum[], totalAmount: 0 };
    }

    // Specific category selected: show item-level breakdown inside that category
    if (selectedCategory !== 'all') {
      const matching = scopedTransactions.filter(
        (tx) => tx.category === selectedCategory
      );
      const total = matching.reduce((sum, tx) => sum + tx.amount, 0);
      if (total <= 0) {
        return { chartData: [] as ChartDatum[], totalAmount: 0 };
      }

      const itemMap = new Map<
        string,
        { label: string; txType: TransactionType; amount: number; count: number }
      >();
      for (const tx of matching) {
        const cleanTitle = tx.title.trim() || tx.category;
        const mapKey = scope === 'all' ? `${tx.type}::${cleanTitle.toLowerCase()}` : cleanTitle.toLowerCase();
        const curr = itemMap.get(mapKey);
        if (curr) {
          curr.amount += tx.amount;
          curr.count += 1;
        } else {
          itemMap.set(mapKey, {
            label: cleanTitle,
            txType: tx.type,
            amount: tx.amount,
            count: 1,
          });
        }
      }

      const sorted = Array.from(itemMap.entries())
        .map(([key, val]) => ({ key, ...val }))
        .sort((a, b) => b.amount - a.amount);

      const primaryHex = getCategoryTheme(selectedCategory, customCategories).hex;
      const palette = [
        primaryHex,
        ...SLICE_FALLBACK_COLORS.filter((c) => c !== primaryHex),
      ];

      const rows: ChartDatum[] = sorted.map((row, idx) => ({
        key: row.key,
        label: row.label,
        category: selectedCategory,
        txType: scope === 'all' ? row.txType : undefined,
        amount: row.amount,
        count: row.count,
        percentage: Number(((row.amount / total) * 100).toFixed(1)),
        color: palette[idx % palette.length],
      }));

      return { chartData: rows, totalAmount: total };
    }

    // All categories view: group by category (and by type when scope === 'all')
    const total = scopedTransactions.reduce((sum, tx) => sum + tx.amount, 0);
    if (total <= 0) {
      return { chartData: [] as ChartDatum[], totalAmount: 0 };
    }

    const catMap = new Map<
      string,
      { category: string; txType: TransactionType; amount: number; count: number }
    >();
    for (const tx of scopedTransactions) {
      const mapKey = scope === 'all' ? `${tx.type}::${tx.category}` : tx.category;
      const curr = catMap.get(mapKey);
      if (curr) {
        curr.amount += tx.amount;
        curr.count += 1;
      } else {
        catMap.set(mapKey, {
          category: tx.category,
          txType: tx.type,
          amount: tx.amount,
          count: 1,
        });
      }
    }

    const sorted = Array.from(catMap.entries())
      .map(([key, val]) => ({ key, ...val }))
      .sort((a, b) => b.amount - a.amount);

    const usedColors = new Set<string>();
    const rows: ChartDatum[] = sorted.map((row) => {
      let color = getCategoryTheme(row.category, customCategories).hex;
      if (usedColors.has(color)) {
        const alt =
          row.txType === 'income'
            ? SLICE_FALLBACK_COLORS.find((c) => !usedColors.has(c)) || '#10b981'
            : SLICE_FALLBACK_COLORS.find((c) => !usedColors.has(c)) || color;
        color = alt;
      }
      usedColors.add(color);

      return {
        key: row.key,
        label: row.category,
        category: row.category,
        txType: scope === 'all' ? row.txType : undefined,
        amount: row.amount,
        count: row.count,
        percentage: Number(((row.amount / total) * 100).toFixed(1)),
        color,
      };
    });

    return { chartData: rows, totalAmount: total };
  }, [scopedTransactions, selectedCategory, scope, customCategories]);

  const centerTitle =
    selectedCategory !== 'all'
      ? selectedCategory
      : scope === 'income'
        ? 'Total Masuk'
        : scope === 'expense'
          ? 'Total Keluar'
          : 'Total Arus';

  const emptyMessage =
    scope === 'income'
      ? 'Belum ada data pemasukan untuk ditampilkan pada grafik.'
      : scope === 'expense'
        ? 'Belum ada data pengeluaran untuk ditampilkan pada grafik.'
        : 'Belum ada data transaksi untuk ditampilkan pada grafik.';

  return (
    <section
      aria-label="Grafik Ringkasan Transaksi"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
    >
      {/* Compact Header with Scope Switch, Category Filter Dropdown, and Chart Type */}
      <div className="px-4 py-2.5 bg-gradient-to-r from-indigo-50 via-violet-50 to-emerald-50/70 dark:from-indigo-950/40 dark:via-violet-950/30 dark:to-emerald-950/25 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
            Grafik Ringkasan
          </h2>
          {chartData.length > 0 && (
            <span className="hidden sm:inline text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
              · {selectedCategory === 'all' ? `${chartData.length} kelompok` : `${chartData.length} item`}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Type Scope Toggle (Semua / Keluar / Masuk) */}
          <div
            role="group"
            aria-label="Filter Jenis Transaksi Grafik"
            className="flex items-center gap-0.5 p-0.5 bg-white/85 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'expense', label: 'Keluar' },
                { id: 'income', label: 'Masuk' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setScope(opt.id)}
                className={`min-h-[28px] px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  scope === opt.id
                    ? opt.id === 'income'
                      ? 'bg-emerald-600 text-white'
                      : opt.id === 'expense'
                        ? 'bg-rose-600 text-white'
                        : 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Specific Category Dropdown Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label="Filter kategori grafik donat"
            className="min-h-[30px] max-w-[170px] px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-indigo-600 dark:focus:border-indigo-400"
          >
            <option value="all">Semua Kategori</option>
            {availableCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          {/* Chart Type Toggle (Donat / Batang) */}
          {chartData.length > 0 && (
            <div
              role="group"
              aria-label="Jenis Grafik"
              className="flex items-center gap-0.5 p-0.5 bg-white/85 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 rounded-lg shrink-0"
            >
              <button
                type="button"
                onClick={() => setChartType('donut')}
                className={`min-h-[28px] px-2.5 py-1 text-[11px] font-semibold rounded-md inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                  chartType === 'donut'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <PieChartIcon className="w-3 h-3" aria-hidden="true" />
                <span>Donat</span>
              </button>
              <button
                type="button"
                onClick={() => setChartType('bar')}
                className={`min-h-[28px] px-2.5 py-1 text-[11px] font-semibold rounded-md inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                  chartType === 'bar'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <BarChart3 className="w-3 h-3" aria-hidden="true" />
                <span>Batang</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
          {emptyMessage}
        </div>
      ) : (
        <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* Recharts Canvas */}
          <div className="lg:col-span-5 relative h-[210px] min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              {chartType === 'donut' ? (
                <PieChart>
                  <Pie
                    data={chartData}
                    dataKey="amount"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={88}
                    paddingAngle={chartData.length > 1 ? 2.5 : 0}
                    stroke={isDark ? '#0f172a' : '#ffffff'}
                    strokeWidth={2}
                  >
                    {chartData.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomChartTooltip />} />
                </PieChart>
              ) : (
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke={isDark ? '#1e293b' : '#e2e8f0'}
                  />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fontSize: 10, fill: isDark ? '#94a3b8' : '#64748b' }}
                    axisLine={{ stroke: isDark ? '#334155' : '#cbd5e1' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={104}
                    tick={{
                      fontSize: 11,
                      fill: isDark ? '#cbd5e1' : '#334155',
                      fontWeight: 500,
                    }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: isDark ? '#1e293b' : '#f1f5f9' }}
                    content={<CustomChartTooltip />}
                  />
                  <Bar dataKey="percentage" radius={[0, 5, 5, 0]} barSize={18}>
                    {chartData.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>

            {chartType === 'donut' && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 max-w-[96px] truncate">
                  {centerTitle}
                </span>
                <span className="text-xs sm:text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {formatIDR(totalAmount)}
                </span>
              </div>
            )}
          </div>

          {/* Compact Breakdown Legend */}
          <div className="lg:col-span-7 max-h-[210px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
            {chartData.map((item) => (
              <div
                key={item.key}
                className="px-3.5 py-2 flex items-center justify-between gap-2 bg-white dark:bg-slate-900 hover:bg-slate-50/70 dark:hover:bg-slate-800/60 transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                    {item.label}
                  </span>
                  {item.txType && (
                    <span
                      className={`text-[10px] font-semibold shrink-0 ${
                        item.txType === 'income'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      · {item.txType === 'income' ? 'Masuk' : 'Keluar'}
                    </span>
                  )}
                  {item.count > 0 && (
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                      ({item.count}x)
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 font-mono tabular-nums text-xs shrink-0">
                  <span className="font-semibold text-indigo-700 dark:text-indigo-400 w-11 text-right">
                    {item.percentage.toFixed(1)}%
                  </span>
                  <span className="text-slate-700 dark:text-slate-300 w-24 text-right">
                    {formatIDR(item.amount)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
