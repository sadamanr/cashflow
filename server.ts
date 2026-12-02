import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, type GenerateContentResponse } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'application/pdf',
]);

const ALLOWED_CATEGORIES = [
  'Makan & Minum',
  'Transportasi',
  'Belanja',
  'Tagihan',
  'Kesehatan',
  'Hiburan',
  'Gaji & Bonus',
  'Lainnya',
];

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '16mb' }));

  app.post('/api/scan-transaction', async (req, res) => {
    try {
      const { imageBase64, mimeType, textData, defaultDate, customCategories } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        textData?: string;
        defaultDate?: string;
        customCategories?: string[];
      };

      const sanitizedCustomCategories = Array.isArray(customCategories)
        ? customCategories
            .filter((c): c is string => typeof c === 'string')
            .map((c) => c.trim().slice(0, 60))
            .filter((c) => c.length > 0 && !ALLOWED_CATEGORIES.includes(c))
            .slice(0, 30)
        : [];
      const effectiveCategories = [...ALLOWED_CATEGORIES, ...sanitizedCustomCategories];

      const trimmedText = typeof textData === 'string' ? textData.trim() : '';
      const hasImage = typeof imageBase64 === 'string' && imageBase64.trim().length > 0;

      if (!hasImage && !trimmedText) {
        res.status(400).json({
          error: 'Masukkan foto/dokumen struk atau teks transaksi terlebih dahulu.',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(500).json({
          error: 'GEMINI_API_KEY belum tersedia di server. Periksa panel Settings > Secrets.',
        });
        return;
      }

      const referenceDate =
        typeof defaultDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(defaultDate)
          ? defaultDate
          : getTodayIso();

      const parts: Array<
        { inlineData: { mimeType: string; data: string } } | { text: string }
      > = [];

      if (hasImage && imageBase64) {
        const cleanMime = (mimeType || 'image/jpeg').toLowerCase();
        if (!ALLOWED_MIME_TYPES.has(cleanMime)) {
          res.status(400).json({
            error: `Format file (${cleanMime}) tidak didukung. Gunakan JPG, PNG, WEBP, HEIC, atau PDF.`,
          });
          return;
        }
        const rawBase64 = imageBase64.includes(',')
          ? imageBase64.split(',')[1] || ''
          : imageBase64;

        parts.push({
          inlineData: {
            mimeType: cleanMime === 'image/jpg' ? 'image/jpeg' : cleanMime,
            data: rawBase64,
          },
        });
      }

      const promptLines = [
        `Tanggal referensi hari ini: ${referenceDate}.`,
        'Ekstrak seluruh transaksi keuangan dari gambar struk, bukti transfer, mutasi rekening, catatan teks, atau data lainnya yang diberikan.',
        'Aturan ekstraksi:',
        '- Tentukan "type": "expense" (pengeluaran/bayar/beli/transfer keluar) atau "income" (pemasukan/gaji/terima transfer/refund).',
        '- Konversi nominal ke angka bulat positif dalam IDR (contoh: "25rb" -> 25000, "1,5jt" -> 1500000, "Rp 48.500" -> 48500). Jika struk memiliki total akhir (Grand Total / Total Bayar), gunakan total akhir sebagai satu transaksi utama kecuali pengguna menulis daftar terpisah beberapa item berbeda.',
        `- Pilih "category" paling sesuai dari daftar ini: ${effectiveCategories.join(', ')}.`,
        `- Gunakan format tanggal YYYY-MM-DD. Jika tanggal tidak tertulis, gunakan ${referenceDate}.`,
        '- Tulis "title" yang singkat dan jelas (nama toko/merchant atau keperluan utama, maksimal 140 karakter).',
        '- Isi "notes" secara ringkas bila ada rincian item atau nomor referensi (maksimal 500 karakter).',
      ];

      if (trimmedText) {
        promptLines.push(`\nData teks dari pengguna:\n"""\n${trimmedText.slice(0, 6000)}\n"""`);
      }

      parts.push({ text: promptLines.join('\n') });

      const response: GenerateContentResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction:
            'Kamu adalah asisten akuntansi pribadi yang akurat membaca struk belanja Indonesia, bukti transfer bank/QRIS, mutasi rekening, dan catatan pengeluaran singkat. Selalu kembalikan JSON valid sesuai skema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: 'Ringkasan 1 kalimat hasil pembacaan AI dalam Bahasa Indonesia.',
              },
              transactions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: {
                      type: Type.STRING,
                      description: "Must be 'expense' or 'income'.",
                    },
                    amount: {
                      type: Type.NUMBER,
                      description: 'Positive numeric amount in IDR.',
                    },
                    title: {
                      type: Type.STRING,
                      description: 'Short merchant or transaction title (max 140 chars).',
                    },
                    category: {
                      type: Type.STRING,
                      description: 'Category name from the allowed list.',
                    },
                    date: {
                      type: Type.STRING,
                      description: 'Date in YYYY-MM-DD format.',
                    },
                    notes: {
                      type: Type.STRING,
                      description: 'Optional concise item breakdown or reference info.',
                    },
                  },
                  required: ['type', 'amount', 'title', 'category', 'date'],
                },
              },
            },
            required: ['summary', 'transactions'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        summary?: string;
        transactions?: Array<{
          type?: string;
          amount?: number;
          title?: string;
          category?: string;
          date?: string;
          notes?: string;
        }>;
      };

      const sanitized = (parsed.transactions || [])
        .map((tx) => {
          const amountNum = Number(tx.amount);
          const safeType = tx.type === 'income' ? 'income' : 'expense';
          const safeTitle = String(tx.title || 'Transaksi').trim().slice(0, 140);
          const safeCategory = effectiveCategories.includes(String(tx.category || ''))
            ? String(tx.category)
            : 'Lainnya';
          const safeDate =
            typeof tx.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(tx.date)
              ? tx.date
              : referenceDate;
          const safeNotes = typeof tx.notes === 'string' ? tx.notes.trim().slice(0, 500) : '';

          return {
            type: safeType,
            amount: Number.isFinite(amountNum) && amountNum > 0 ? Math.round(amountNum) : 0,
            title: safeTitle || 'Transaksi',
            category: safeCategory,
            date: safeDate,
            notes: safeNotes,
          };
        })
        .filter((tx) => tx.amount > 0);

      if (sanitized.length === 0) {
        res.status(422).json({
          error:
            'AI tidak menemukan nominal transaksi yang jelas dari input tersebut. Coba foto yang lebih terang atau sertakan nominalnya.',
        });
        return;
      }

      res.json({
        summary: parsed.summary || `Berhasil mengekstrak ${sanitized.length} transaksi.`,
        transactions: sanitized,
      });
    } catch (error) {
      console.error('Error in /api/scan-transaction:', error);
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error: 'API Key Gemini tidak valid atau ditolak. Periksa pengaturan di panel Settings > Secrets.',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'Kuota API Gemini sedang penuh. Tunggu sebentar atau periksa tier API key Anda.',
        });
        return;
      }
      res.status(500).json({
        error: `Gagal memproses scan AI: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

startServer();
