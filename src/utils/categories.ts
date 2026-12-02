import {
  CATEGORY_COLOR_KEYS,
  type CategoryColorKey,
  type CustomCategory,
  type TransactionCategory,
  type TransactionType,
} from '../types';

export interface CategoryTheme {
  text: string;
  bg: string;
  border: string;
  bar: string;
  activeBg: string;
  activeBorder: string;
  activeText: string;
  hex: string;
}

export interface CategoryPaletteOption extends CategoryTheme {
  key: CategoryColorKey;
  label: string;
  swatch: string;
}

export const CATEGORY_COLOR_PALETTE: Record<CategoryColorKey, CategoryPaletteOption> = {
  amber: {
    key: 'amber',
    label: 'Kuning Amber',
    swatch: 'bg-amber-500',
    text: 'text-amber-700 dark:text-amber-300',
    bg: 'bg-amber-50 dark:bg-amber-950/40',
    border: 'border-amber-200 dark:border-amber-800',
    bar: 'bg-amber-500',
    activeBg: 'bg-amber-50 dark:bg-amber-950/60',
    activeBorder: 'border-amber-500 dark:border-amber-400',
    activeText: 'text-amber-900 dark:text-amber-100',
    hex: '#f59e0b',
  },
  sky: {
    key: 'sky',
    label: 'Biru Langit',
    swatch: 'bg-sky-500',
    text: 'text-sky-700 dark:text-sky-300',
    bg: 'bg-sky-50 dark:bg-sky-950/40',
    border: 'border-sky-200 dark:border-sky-800',
    bar: 'bg-sky-500',
    activeBg: 'bg-sky-50 dark:bg-sky-950/60',
    activeBorder: 'border-sky-500 dark:border-sky-400',
    activeText: 'text-sky-900 dark:text-sky-100',
    hex: '#0ea5e9',
  },
  violet: {
    key: 'violet',
    label: 'Ungu Violet',
    swatch: 'bg-violet-500',
    text: 'text-violet-700 dark:text-violet-300',
    bg: 'bg-violet-50 dark:bg-violet-950/40',
    border: 'border-violet-200 dark:border-violet-800',
    bar: 'bg-violet-500',
    activeBg: 'bg-violet-50 dark:bg-violet-950/60',
    activeBorder: 'border-violet-500 dark:border-violet-400',
    activeText: 'text-violet-900 dark:text-violet-100',
    hex: '#8b5cf6',
  },
  rose: {
    key: 'rose',
    label: 'Merah Mawar',
    swatch: 'bg-rose-500',
    text: 'text-rose-700 dark:text-rose-300',
    bg: 'bg-rose-50 dark:bg-rose-950/40',
    border: 'border-rose-200 dark:border-rose-800',
    bar: 'bg-rose-500',
    activeBg: 'bg-rose-50 dark:bg-rose-950/60',
    activeBorder: 'border-rose-500 dark:border-rose-400',
    activeText: 'text-rose-900 dark:text-rose-100',
    hex: '#f43f5e',
  },
  teal: {
    key: 'teal',
    label: 'Hijau Toska',
    swatch: 'bg-teal-500',
    text: 'text-teal-700 dark:text-teal-300',
    bg: 'bg-teal-50 dark:bg-teal-950/40',
    border: 'border-teal-200 dark:border-teal-800',
    bar: 'bg-teal-500',
    activeBg: 'bg-teal-50 dark:bg-teal-950/60',
    activeBorder: 'border-teal-500 dark:border-teal-400',
    activeText: 'text-teal-900 dark:text-teal-100',
    hex: '#14b8a6',
  },
  fuchsia: {
    key: 'fuchsia',
    label: 'Magenta',
    swatch: 'bg-fuchsia-500',
    text: 'text-fuchsia-700 dark:text-fuchsia-300',
    bg: 'bg-fuchsia-50 dark:bg-fuchsia-950/40',
    border: 'border-fuchsia-200 dark:border-fuchsia-800',
    bar: 'bg-fuchsia-500',
    activeBg: 'bg-fuchsia-50 dark:bg-fuchsia-950/60',
    activeBorder: 'border-fuchsia-500 dark:border-fuchsia-400',
    activeText: 'text-fuchsia-900 dark:text-fuchsia-100',
    hex: '#d946ef',
  },
  emerald: {
    key: 'emerald',
    label: 'Hijau Zamrud',
    swatch: 'bg-emerald-500',
    text: 'text-emerald-700 dark:text-emerald-300',
    bg: 'bg-emerald-50 dark:bg-emerald-950/40',
    border: 'border-emerald-200 dark:border-emerald-800',
    bar: 'bg-emerald-500',
    activeBg: 'bg-emerald-50 dark:bg-emerald-950/60',
    activeBorder: 'border-emerald-500 dark:border-emerald-400',
    activeText: 'text-emerald-900 dark:text-emerald-100',
    hex: '#10b981',
  },
  indigo: {
    key: 'indigo',
    label: 'Biru Indigo',
    swatch: 'bg-indigo-500',
    text: 'text-indigo-700 dark:text-indigo-300',
    bg: 'bg-indigo-50 dark:bg-indigo-950/40',
    border: 'border-indigo-200 dark:border-indigo-800',
    bar: 'bg-indigo-500',
    activeBg: 'bg-indigo-50 dark:bg-indigo-950/60',
    activeBorder: 'border-indigo-500 dark:border-indigo-400',
    activeText: 'text-indigo-900 dark:text-indigo-100',
    hex: '#6366f1',
  },
  orange: {
    key: 'orange',
    label: 'Oranye',
    swatch: 'bg-orange-500',
    text: 'text-orange-700 dark:text-orange-300',
    bg: 'bg-orange-50 dark:bg-orange-950/40',
    border: 'border-orange-200 dark:border-orange-800',
    bar: 'bg-orange-500',
    activeBg: 'bg-orange-50 dark:bg-orange-950/60',
    activeBorder: 'border-orange-500 dark:border-orange-400',
    activeText: 'text-orange-900 dark:text-orange-100',
    hex: '#f97316',
  },
  cyan: {
    key: 'cyan',
    label: 'Biru Cyan',
    swatch: 'bg-cyan-500',
    text: 'text-cyan-700 dark:text-cyan-300',
    bg: 'bg-cyan-50 dark:bg-cyan-950/40',
    border: 'border-cyan-200 dark:border-cyan-800',
    bar: 'bg-cyan-500',
    activeBg: 'bg-cyan-50 dark:bg-cyan-950/60',
    activeBorder: 'border-cyan-500 dark:border-cyan-400',
    activeText: 'text-cyan-900 dark:text-cyan-100',
    hex: '#06b6d4',
  },
};

const DEFAULT_CATEGORY_COLOR_MAP: Record<string, CategoryColorKey> = {
  'Makan & Minum': 'amber',
  Transportasi: 'sky',
  Belanja: 'violet',
  Tagihan: 'rose',
  Kesehatan: 'teal',
  Hiburan: 'fuchsia',
  'Gaji & Bonus': 'emerald',
  Lainnya: 'indigo',
};

function hashCategoryColorKey(name: string): CategoryColorKey {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return CATEGORY_COLOR_KEYS[hash % CATEGORY_COLOR_KEYS.length];
}

export function getCategoryTheme(
  category: string,
  customCategories: CustomCategory[] = []
): CategoryTheme {
  const defaultColorKey = DEFAULT_CATEGORY_COLOR_MAP[category];
  if (defaultColorKey) {
    return CATEGORY_COLOR_PALETTE[defaultColorKey];
  }

  const normalized = category.trim().toLowerCase();
  const customMatch = customCategories.find(
    (c) => c.name.trim().toLowerCase() === normalized
  );
  if (customMatch && CATEGORY_COLOR_PALETTE[customMatch.colorKey]) {
    return CATEGORY_COLOR_PALETTE[customMatch.colorKey];
  }

  if (normalized) {
    return CATEGORY_COLOR_PALETTE[hashCategoryColorKey(normalized)];
  }

  return CATEGORY_COLOR_PALETTE.indigo;
}

const KEYWORD_RULES: Array<{
  category: TransactionCategory;
  keywords: string[];
}> = [
  {
    category: 'Gaji & Bonus',
    keywords: [
      'gaji',
      'salary',
      'payroll',
      'bonus',
      'thr',
      'insentif',
      'komisi',
      'dividen',
      'honor',
      'upah',
      'pendapatan',
      'omzet',
      'cashback',
      'refund',
      'hibah',
      'klien',
    ],
  },
  {
    category: 'Makan & Minum',
    keywords: [
      'makan',
      'minum',
      'kopi',
      'coffee',
      'cafe',
      'kafe',
      'starbucks',
      'kenangan',
      'janji jiwa',
      'fore',
      'tuku',
      'bakso',
      'mie',
      'nasi',
      'ayam',
      'geprek',
      'soto',
      'sate',
      'warteg',
      'padang',
      'warung',
      'resto',
      'restoran',
      'mcd',
      'kfc',
      'hokben',
      'pizza',
      'burger',
      'gofood',
      'grabfood',
      'shopeefood',
      'sarapan',
      'jajan',
      'snack',
      'cemilan',
      'roti',
      'kue',
      'boba',
      'teh',
      'sushi',
      'ramen',
      'seblak',
      'galon',
      'aqua',
      'catering',
      'es',
    ],
  },
  {
    category: 'Transportasi',
    keywords: [
      'bensin',
      'bbm',
      'pertamina',
      'pertalite',
      'pertamax',
      'shell',
      'spbu',
      'parkir',
      'tol',
      'e-toll',
      'etoll',
      'gojek',
      'goride',
      'gocar',
      'grab',
      'grabbike',
      'grabcar',
      'maxim',
      'indrive',
      'bluebird',
      'taksi',
      'ojek',
      'ojol',
      'kereta',
      'krl',
      'commuter',
      'mrt',
      'lrt',
      'transjakarta',
      'bus',
      'pesawat',
      'garuda',
      'citilink',
      'kai',
      'servis motor',
      'servis mobil',
      'oli',
      'ban',
      'cuci motor',
      'cuci mobil',
      'tambal',
    ],
  },
  {
    category: 'Tagihan',
    keywords: [
      'listrik',
      'pln',
      'token',
      'pdam',
      'internet',
      'wifi',
      'indihome',
      'biznet',
      'firstmedia',
      'myrepublic',
      'pulsa',
      'paket data',
      'kuota',
      'telkomsel',
      'xl',
      'indosat',
      'smartfren',
      'cicilan',
      'kpr',
      'angsuran',
      'sewa',
      'kost',
      'kos',
      'kontrakan',
      'pajak',
      'pbb',
      'stnk',
      'bpjs',
      'asuransi',
      'kartu kredit',
      'paylater',
      'tagihan',
      'iuran',
      'ipl',
      'air',
    ],
  },
  {
    category: 'Kesehatan',
    keywords: [
      'obat',
      'apotek',
      'kimia farma',
      'k24',
      'halodoc',
      'dokter',
      'klinik',
      'rumah sakit',
      'rs',
      'puskesmas',
      'gigi',
      'dentist',
      'vitamin',
      'suplemen',
      'medical',
      'cek darah',
      'terapi',
      'fisioterapi',
      'kacamata',
      'optik',
      'masker',
    ],
  },
  {
    category: 'Hiburan',
    keywords: [
      'nonton',
      'bioskop',
      'xxi',
      'cgv',
      'cinepolis',
      'netflix',
      'spotify',
      'youtube',
      'disney',
      'vidio',
      'viu',
      'game',
      'steam',
      'playstation',
      'ps5',
      'nintendo',
      'topup',
      'top up',
      'liburan',
      'wisata',
      'hotel',
      'staycation',
      'rekreasi',
      'karaoke',
      'konser',
      'billiard',
      'gym',
      'futsal',
      'badminton',
      'padel',
      'renang',
      'tiket',
    ],
  },
  {
    category: 'Belanja',
    keywords: [
      'belanja',
      'indomaret',
      'alfamart',
      'alfamidi',
      'superindo',
      'hypermart',
      'transmart',
      'ikea',
      'uniqlo',
      'shopee',
      'tokopedia',
      'lazada',
      'blibli',
      'baju',
      'celana',
      'sepatu',
      'tas',
      'skincare',
      'sabun',
      'shampoo',
      'deterjen',
      'beras',
      'sayur',
      'buah',
      'pasar',
      'minimarket',
      'supermarket',
      'sembako',
      'perabot',
      'elektronik',
      'laptop',
      'kado',
      'hadiah',
      'parfum',
      'hp',
    ],
  },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesKeyword(normalizedTitle: string, keyword: string): boolean {
  if (keyword.length <= 4) {
    const boundaryPattern = new RegExp(
      `(?:^|[\\s,./-])${escapeRegex(keyword)}(?=$|[\\s,./-])`,
      'i'
    );
    return boundaryPattern.test(normalizedTitle);
  }
  return normalizedTitle.includes(keyword);
}

export function suggestCategoryFromTitle(
  title: string,
  type: TransactionType,
  customCategories: CustomCategory[] = []
): { category: string; matchedKeyword: string } | null {
  const normalized = title.toLowerCase().trim();
  if (normalized.length < 2) return null;

  // Check custom category names first so user-created categories get smart auto-match too
  for (const custom of customCategories) {
    const keyword = custom.name.trim().toLowerCase();
    if (keyword.length >= 2 && matchesKeyword(normalized, keyword)) {
      return {
        category: custom.name,
        matchedKeyword: keyword,
      };
    }
  }

  for (const rule of KEYWORD_RULES) {
    if (rule.category === 'Gaji & Bonus' && type === 'expense') {
      continue;
    }
    for (const keyword of rule.keywords) {
      if (matchesKeyword(normalized, keyword)) {
        return {
          category: rule.category,
          matchedKeyword: keyword,
        };
      }
    }
  }

  return null;
}
