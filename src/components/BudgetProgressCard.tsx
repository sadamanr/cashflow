import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, SlidersHorizontal, Trash2 } from 'lucide-react';
import type { BudgetSetting } from '../types';
import { BLUEPRINT_CONSTRAINTS, formatIDR, parseNumericInput } from '../utils/validation';

interface BudgetProgressCardProps {
  budget: BudgetSetting | null;
  monthExpense: number;
  onSaveBudget: (setting: BudgetSetting) => Promise<void>;
  onDeleteBudget: () => Promise<void>;
  isSaving: boolean;
}

const BUDGET_PRESETS = [1000000, 3000000, 5000000, 10000000];
const THRESHOLD_OPTIONS = [70, 80, 90];

export function BudgetProgressCard({
  budget,
  monthExpense,
  onSaveBudget,
  onDeleteBudget,
  isSaving,
}: BudgetProgressCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [limitInput, setLimitInput] = useState<number>(budget?.monthlyLimit || 3000000);
  const [thresholdInput, setThresholdInput] = useState<number>(
    budget?.warningThreshold || 80
  );
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (budget && !isEditing) {
      setLimitInput(budget.monthlyLimit);
      setThresholdInput(budget.warningThreshold);
    }
  }, [budget, isEditing]);

  const monthLabel = new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const handleOpenEdit = () => {
    setLimitInput(budget?.monthlyLimit || 3000000);
    setThresholdInput(budget?.warningThreshold || 80);
    setErrorMsg('');
    setIsEditing(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanLimit = Math.round(Number(limitInput));
    const cleanThreshold = Math.min(99, Math.max(50, Math.round(Number(thresholdInput))));

    if (
      !Number.isFinite(cleanLimit) ||
      cleanLimit <= 0 ||
      cleanLimit > BLUEPRINT_CONSTRAINTS.maxAmount
    ) {
      setErrorMsg('Batas anggaran harus lebih dari Rp 0 dan maksimal Rp 100 miliar.');
      return;
    }

    try {
      await onSaveBudget({
        monthlyLimit: cleanLimit,
        warningThreshold: cleanThreshold,
      });
      setIsEditing(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan batas anggaran.'
      );
    }
  };

  const handleDelete = async () => {
    setErrorMsg('');
    try {
      await onDeleteBudget();
      setIsEditing(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menghapus batas anggaran.'
      );
    }
  };

  // Unconfigured state
  if (!budget && !isEditing) {
    return (
      <section
        aria-label="Pengaturan Anggaran Bulanan"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Batas Anggaran Bulanan ({monthLabel})
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Tetapkan batas pengeluaran bulanan untuk memantau pemakaian anggaran secara otomatis.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleOpenEdit}
          className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          Atur Batas Anggaran
        </button>
      </section>
    );
  }

  // Inline Editor state
  if (isEditing) {
    const formattedLimit =
      limitInput > 0 ? new Intl.NumberFormat('id-ID').format(limitInput) : '';

    return (
      <section
        aria-label="Ubah Batas Anggaran Bulanan"
        className="bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 rounded-xl overflow-hidden"
      >
        <div className="px-5 py-3.5 bg-gradient-to-r from-indigo-50 via-sky-50 to-white dark:from-indigo-950/50 dark:via-slate-900 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Atur Batas Anggaran — {monthLabel}
          </h2>
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
          >
            Batal
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="budget-limit-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Batas Pengeluaran Bulanan
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono font-semibold text-indigo-700 dark:text-indigo-300 select-none">
                  Rp
                </span>
                <input
                  id="budget-limit-input"
                  type="text"
                  inputMode="numeric"
                  value={formattedLimit}
                  onChange={(e) => setLimitInput(parseNumericInput(e.target.value))}
                  placeholder="3.000.000"
                  className="w-full pl-11 pr-4 py-2.5 text-base font-mono font-semibold text-slate-900 dark:text-slate-100 bg-indigo-50/40 dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 rounded-lg focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-600 dark:focus:border-indigo-400 focus:ring-2 focus:ring-indigo-600/15"
                  required
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                {BUDGET_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setLimitInput(preset)}
                    className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md border transition-colors whitespace-nowrap ${
                      limitInput === preset
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {preset / 1000000}jt
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                Peringatan Saat Pengeluaran Mencapai
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {THRESHOLD_OPTIONS.map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setThresholdInput(pct)}
                    className={`min-h-[38px] px-3 py-1.5 text-xs font-mono font-semibold rounded-md transition-colors whitespace-nowrap ${
                      thresholdInput === pct
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                Progress bar berubah warna peringatan saat pemakaian menyentuh {thresholdInput}%.
              </p>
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

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              {budget && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isSaving}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hapus Batas</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="min-h-[40px] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                {isSaving ? 'Menyimpan...' : 'Simpan Anggaran'}
              </button>
            </div>
          </div>
        </form>
      </section>
    );
  }

  // Active Progress Display
  const limit = budget!.monthlyLimit;
  const threshold = budget!.warningThreshold;
  const rawPct = limit > 0 ? (monthExpense / limit) * 100 : 0;
  const displayPct = Math.round(rawPct);
  const barWidth = Math.min(100, Math.max(0, rawPct));
  const remaining = limit - monthExpense;

  const isExceeded = rawPct >= 100;
  const isNearLimit = !isExceeded && rawPct >= threshold;

  const containerStyle = isExceeded
    ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800'
    : isNearLimit
      ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800'
      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800';

  const barStyle = isExceeded
    ? 'bg-rose-600'
    : isNearLimit
      ? 'bg-amber-500'
      : 'bg-emerald-600';

  const statusTextStyle = isExceeded
    ? 'text-rose-800 dark:text-rose-300'
    : isNearLimit
      ? 'text-amber-800 dark:text-amber-300'
      : 'text-emerald-700 dark:text-emerald-400';

  return (
    <section
      aria-label="Progress Anggaran Bulanan"
      className={`border rounded-xl p-5 space-y-3.5 transition-colors ${containerStyle}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          {isExceeded ? (
            <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" aria-hidden="true" />
          ) : isNearLimit ? (
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          )}
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Anggaran Bulan {monthLabel}
          </h2>
          <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">·</span>
          <span className={`text-xs font-semibold ${statusTextStyle}`}>
            {isExceeded
              ? 'Melebihi Batas Anggaran'
              : isNearLimit
                ? `Mendekati Batas (${displayPct}%)`
                : `Aman (${displayPct}% terpakai)`}
          </span>
        </div>

        <button
          type="button"
          onClick={handleOpenEdit}
          className="min-h-[34px] px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-500 hover:bg-indigo-50/60 dark:hover:bg-slate-700 rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Ubah Batas</span>
        </button>
      </div>

      {/* Visual Progress Bar with Threshold Marker */}
      <div className="relative">
        <div
          role="progressbar"
          aria-valuenow={Math.min(100, displayPct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Persentase penggunaan anggaran bulanan"
          className="w-full h-3.5 bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden"
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${barStyle}`}
            style={{ width: `${barWidth}%` }}
          />
        </div>
        <div
          title={`Ambang peringatan ${threshold}%`}
          className="absolute top-0 bottom-0 w-0.5 bg-slate-700/40 dark:bg-slate-200/50 pointer-events-none"
          style={{ left: `${threshold}%` }}
        />
      </div>

      {/* Numeric Breakdown */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono">
          <span className="text-slate-700 dark:text-slate-300">
            Terpakai:{' '}
            <strong className="text-slate-900 dark:text-slate-100">{formatIDR(monthExpense)}</strong>
          </span>
          <span className="text-slate-700 dark:text-slate-300">
            Batas: <strong className="text-slate-900 dark:text-slate-100">{formatIDR(limit)}</strong>
          </span>
        </div>

        <span
          className={`font-mono font-semibold ${
            remaining < 0 ? 'text-rose-700 dark:text-rose-400' : 'text-slate-700 dark:text-slate-300'
          }`}
        >
          {remaining >= 0
            ? `Sisa anggaran: ${formatIDR(remaining)}`
            : `Melampaui batas: ${formatIDR(Math.abs(remaining))}`}
        </span>
      </div>

      {/* Contextual Alert Message when approaching or exceeding limit */}
      {(isNearLimit || isExceeded) && (
        <p
          role="status"
          className={`text-xs font-medium px-3.5 py-2 rounded-lg border ${
            isExceeded
              ? 'bg-rose-100/80 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
              : 'bg-amber-100/80 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
          }`}
        >
          {isExceeded
            ? `Pengeluaran bulan ini telah melampaui batas anggaran sebesar ${formatIDR(Math.abs(remaining))}.`
            : `Perhatian: pengeluaran sudah mencapai ${displayPct}% dari batas bulanan (ambang peringatan ${threshold}%).`}
        </p>
      )}
    </section>
  );
}
