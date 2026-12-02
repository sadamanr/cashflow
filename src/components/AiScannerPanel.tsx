import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  FileText,
  Loader2,
  ScanLine,
  Trash2,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  TRANSACTION_CATEGORIES,
  type CustomCategory,
  type TransactionDraft,
  type TransactionType,
} from '../types';
import { formatIDR, getTodayIso } from '../utils/validation';

interface AiScannerPanelProps {
  customCategories: CustomCategory[];
  onApplySingleToForm: (draft: TransactionDraft) => void;
  onSaveDrafts: (drafts: TransactionDraft[]) => Promise<void>;
  isSaving: boolean;
}

interface ScannedItem extends TransactionDraft {
  tempId: string;
  selected: boolean;
}

const SAMPLE_TEXT =
  'Transfer BCA keluar ke Warung Mbak Yuni Rp 42.000 makan siang, beli kopi kenangan 24rb, bayar parkir 5rb, terima transfer gaji 4.500.000';

export function AiScannerPanel({
  customCategories,
  onApplySingleToForm,
  onSaveDrafts,
  isSaving,
}: AiScannerPanelProps) {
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
    return list;
  }, [customCategories]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [imageBase64, setImageBase64] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [textData, setTextData] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanError, setScanError] = useState<string>('');
  const [scanSummary, setScanSummary] = useState<string>('');
  const [scannedItems, setScannedItems] = useState<ScannedItem[]>([]);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string>('');

  const handleFile = (file: File) => {
    setScanError('');
    setSaveSuccessMsg('');
    const maxBytes = 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      setScanError('Ukuran file maksimal 10 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      setImageBase64(result);
      setMimeType(file.type || 'image/jpeg');
      setFileName(file.name);
    };
    reader.onerror = () => {
      setScanError('Gagal membaca file yang dipilih.');
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const blob = item.getAsFile();
        if (blob) {
          handleFile(blob);
          e.preventDefault();
          return;
        }
      }
    }
  };

  const clearAttachment = () => {
    setImageBase64('');
    setMimeType('');
    setFileName('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleScan = async () => {
    setScanError('');
    setScanSummary('');
    setSaveSuccessMsg('');

    if (!imageBase64 && !textData.trim()) {
      setScanError(
        'Unggah foto struk/dokumen atau masukkan teks catatan transaksi terlebih dahulu.'
      );
      return;
    }

    setIsScanning(true);
    try {
      const res = await fetch('/api/scan-transaction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: imageBase64 || undefined,
          mimeType: mimeType || undefined,
          textData: textData.trim() || undefined,
          defaultDate: getTodayIso(),
          customCategories: customCategories.map((c) => c.name),
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        summary?: string;
        transactions?: Array<{
          type: TransactionType;
          amount: number;
          title: string;
          category: string;
          date: string;
          notes?: string;
        }>;
      };

      if (!res.ok) {
        throw new Error(data.error || 'Gagal melakukan scan AI.');
      }

      const sourceType = imageBase64 ? 'ai_image' : 'ai_text';
      const mapped: ScannedItem[] = (data.transactions || []).map((tx, idx) => ({
        tempId: `${Date.now()}-${idx}`,
        selected: true,
        type: tx.type === 'income' ? 'income' : 'expense',
        amount: Number(tx.amount) || 0,
        title: tx.title || 'Transaksi',
        category: tx.category || 'Lainnya',
        date: tx.date || getTodayIso(),
        notes: tx.notes || '',
        source: sourceType,
      }));

      setScanSummary(data.summary || `Terdeteksi ${mapped.length} transaksi.`);
      setScannedItems(mapped);
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat scan AI.'
      );
    } finally {
      setIsScanning(false);
    }
  };

  const updateScannedItem = (
    tempId: string,
    patch: Partial<ScannedItem>
  ) => {
    setScannedItems((prev) =>
      prev.map((item) => (item.tempId === tempId ? { ...item, ...patch } : item))
    );
  };

  const removeScannedItem = (tempId: string) => {
    setScannedItems((prev) => prev.filter((item) => item.tempId !== tempId));
  };

  const handleSaveSelected = async () => {
    const selected = scannedItems.filter((i) => i.selected && i.amount > 0 && i.title.trim());
    if (selected.length === 0) {
      setScanError('Pilih minimal satu transaksi dengan nominal dan keterangan valid.');
      return;
    }

    try {
      await onSaveDrafts(
        selected.map(({ tempId: _t, selected: _s, ...draft }) => draft)
      );
      setSaveSuccessMsg(`${selected.length} transaksi hasil scan berhasil disimpan.`);
      setScannedItems([]);
      setScanSummary('');
      clearAttachment();
      setTextData('');
      setTimeout(() => setSaveSuccessMsg(''), 3500);
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : 'Gagal menyimpan hasil scan.'
      );
    }
  };

  const selectedCount = scannedItems.filter((i) => i.selected).length;

  return (
    <section
      aria-label="Scan Data Transaksi dengan AI"
      onPaste={handlePaste}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between h-full"
    >
      <div>
        <div className="px-6 py-4 bg-gradient-to-r from-violet-50 via-indigo-50 to-sky-50 dark:from-violet-950/40 dark:via-indigo-950/30 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-violet-600 text-white flex items-center justify-center shrink-0">
            <ScanLine className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Scan AI — Foto & Data Lainnya
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Unggah foto struk, screenshot transfer, PDF, atau tempel teks mutasi.
            </p>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {/* Upload / Dropzone for Photo or PDF */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
              }}
              className="sr-only"
              id="ai-file-input"
            />

            {!imageBase64 ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-lg p-4 transition-colors ${
                  isDragging
                    ? 'border-violet-600 bg-violet-50 dark:bg-violet-950/40'
                    : 'border-violet-200 dark:border-violet-800 bg-violet-50/40 dark:bg-slate-800/60 hover:border-violet-400 dark:hover:border-violet-600'
                }`}
              >
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-left">
                    <div className="w-10 h-10 rounded-lg bg-white dark:bg-slate-800 border border-violet-200 dark:border-violet-800 flex items-center justify-center text-violet-600 dark:text-violet-300 shrink-0">
                      <Camera className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                        Foto struk, bukti transfer, atau PDF
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Tarik file ke sini, pilih file, atau tempel gambar (Ctrl+V)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-violet-700 dark:text-violet-200 bg-white dark:bg-slate-800 border border-violet-200 dark:border-violet-700 hover:bg-violet-50 dark:hover:bg-slate-700 rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Pilih Foto / File</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="border border-violet-200 dark:border-violet-800 rounded-lg p-3 bg-violet-50/40 dark:bg-slate-800/70 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {mimeType.startsWith('image/') ? (
                    <img
                      src={imageBase64}
                      alt="Pratinjau dokumen transaksi"
                      className="w-14 h-14 object-cover rounded-md border border-violet-200 dark:border-violet-700 shrink-0 bg-white dark:bg-slate-900"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-md border border-violet-200 dark:border-violet-700 bg-white dark:bg-slate-900 flex items-center justify-center text-violet-600 dark:text-violet-300 shrink-0">
                      <FileText className="w-6 h-6" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {fileName || 'Lampiran siap dipindai'}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {mimeType} · Siap dipindai AI
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearAttachment}
                  className="min-h-[36px] px-2.5 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-md inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hapus</span>
                </button>
              </div>
            )}
          </div>

          {/* Text / Other Data Input */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="ai-text-data"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Atau tempel teks / data lainnya
              </label>
              <button
                type="button"
                onClick={() => setTextData(SAMPLE_TEXT)}
                className="text-xs font-semibold text-violet-700 dark:text-violet-300 hover:text-violet-800 dark:hover:text-violet-200 hover:underline whitespace-nowrap"
              >
                Isi contoh teks
              </button>
            </div>
            <textarea
              id="ai-text-data"
              rows={3}
              value={textData}
              onChange={(e) => setTextData(e.target.value)}
              placeholder="Tempel notifikasi m-banking, pesan WhatsApp, mutasi, atau ketik bebas seperti: 'beli bensin 50rb, makan siang 35rb, terima transfer 500rb'"
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-violet-600 dark:focus:border-violet-400 focus:ring-2 focus:ring-violet-600/15 transition-colors resize-none"
            />
          </div>

          {/* Scan Button */}
          <button
            type="button"
            onClick={handleScan}
            disabled={isScanning || (!imageBase64 && !textData.trim())}
            className="w-full min-h-[42px] px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            {isScanning ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Memindai data dengan AI...</span>
              </>
            ) : (
              <>
                <ScanLine className="w-4 h-4" aria-hidden="true" />
                <span>Scan dengan AI</span>
              </>
            )}
          </button>

          {scanError && (
            <p
              role="alert"
              className="text-sm text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-lg px-3.5 py-2.5"
            >
              {scanError}
            </p>
          )}

          <AnimatePresence>
            {saveSuccessMsg && (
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
                <span className="font-medium">{saveSuccessMsg}</span>
              </motion.div>
            )}
          </AnimatePresence>

        {/* AI Scan Result List */}
        {scannedItems.length > 0 && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {scanSummary}
              </p>
              <button
                type="button"
                onClick={() => {
                  setScannedItems([]);
                  setScanSummary('');
                }}
                className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 whitespace-nowrap"
              >
                Bersihkan
              </button>
            </div>

            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
              {scannedItems.map((item) => (
                <div key={item.tempId} className="p-3 bg-white dark:bg-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={(e) =>
                          updateScannedItem(item.tempId, {
                            selected: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-emerald-600 rounded shrink-0"
                      />
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) =>
                          updateScannedItem(item.tempId, { title: e.target.value })
                        }
                        aria-label="Keterangan hasil scan"
                        className="w-full text-sm font-medium text-slate-900 dark:text-slate-100 bg-transparent border-b border-transparent focus:border-slate-300 dark:focus:border-slate-600 focus:outline-none truncate"
                      />
                    </label>
                    <span
                      className={`text-sm font-mono font-semibold whitespace-nowrap ${
                        item.type === 'income'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {item.type === 'income' ? '+' : '-'} {formatIDR(item.amount)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pl-6">
                    <div className="flex items-center gap-2 flex-wrap">
                      <select
                        value={item.type}
                        onChange={(e) =>
                          updateScannedItem(item.tempId, {
                            type: e.target.value === 'income' ? 'income' : 'expense',
                          })
                        }
                        aria-label="Jenis hasil scan"
                        className="text-xs text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-2 py-1"
                      >
                        <option value="expense">Pengeluaran</option>
                        <option value="income">Pemasukan</option>
                      </select>
                      <select
                        value={item.category}
                        onChange={(e) =>
                          updateScannedItem(item.tempId, { category: e.target.value })
                        }
                        aria-label="Kategori hasil scan"
                        className="text-xs text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-2 py-1"
                      >
                        {availableCategories.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={item.amount}
                        onChange={(e) =>
                          updateScannedItem(item.tempId, {
                            amount: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        aria-label="Nominal hasil scan"
                        className="w-28 text-xs font-mono text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-2 py-1"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      {scannedItems.length === 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const { tempId: _t, selected: _s, ...draft } = item;
                            onApplySingleToForm(draft);
                          }}
                          className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
                        >
                          Salin ke Form
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeScannedItem(item.tempId)}
                        className="text-xs text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                        title="Hapus baris ini"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <motion.button
              type="button"
              onClick={handleSaveSelected}
              disabled={isSaving || selectedCount === 0}
              whileTap={{ scale: 0.98 }}
              className="w-full min-h-[42px] px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              {isSaving
                ? 'Menyimpan...'
                : `Simpan ${selectedCount} Transaksi ke BukuKas`}
            </motion.button>
          </div>
        )}
        </div>
      </div>

      {scannedItems.length === 0 && (
        <div className="px-6 py-4 bg-slate-50/70 dark:bg-slate-950/40 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
          Mendukung struk belanja retail, bukti transfer bank/QRIS, invoice PDF, dan catatan teks cepat.
        </div>
      )}
    </section>
  );
}
