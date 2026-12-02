import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  History,
  Home,
  LogIn,
  LogOut,
  MessageCircle,
  Moon,
  PieChart,
  Plus,
  Sun,
  Wallet,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AiScannerPanel } from './components/AiScannerPanel';
import { BudgetProgressCard } from './components/BudgetProgressCard';
import { CategoryManagerModal } from './components/CategoryManagerModal';
import { QuickEntryForm } from './components/QuickEntryForm';
import { SummaryView } from './components/SummaryView';
import { TransactionTable } from './components/TransactionTable';
import { WhatsAppReportPanel } from './components/WhatsAppReportPanel';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import {
  CATEGORY_COLOR_KEYS,
  TRANSACTION_CATEGORIES,
  type BudgetSetting,
  type CategoryColorKey,
  type CustomCategory,
  type Transaction,
  type TransactionDraft,
} from './types';
import {
  BLUEPRINT_CONSTRAINTS,
  formatIDR,
  getTodayIso,
  sanitizeTransactionDraft,
} from './utils/validation';

type ActiveView = 'home' | 'history' | 'summary' | 'whatsapp';

const LOCAL_STORAGE_KEY = 'bukukas_local_transactions_v1';
const LOCAL_BUDGET_KEY = 'bukukas_local_budget_v1';
const LOCAL_CATEGORIES_KEY = 'bukukas_local_categories_v1';
const LOCAL_THEME_KEY = 'bukukas_theme_v1';

function loadInitialDarkMode(): boolean {
  try {
    const saved = localStorage.getItem(LOCAL_THEME_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    );
  } catch {
    return false;
  }
}

function loadLocalBudget(): BudgetSetting | null {
  try {
    const raw = localStorage.getItem(LOCAL_BUDGET_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BudgetSetting>;
    const limit = Number(parsed.monthlyLimit);
    const threshold = Number(parsed.warningThreshold);
    if (Number.isFinite(limit) && limit > 0) {
      return {
        monthlyLimit: Math.round(limit),
        warningThreshold:
          Number.isFinite(threshold) && threshold >= 50 && threshold <= 99
            ? Math.round(threshold)
            : 80,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveLocalBudget(setting: BudgetSetting | null) {
  try {
    if (!setting) {
      localStorage.removeItem(LOCAL_BUDGET_KEY);
    } else {
      localStorage.setItem(LOCAL_BUDGET_KEY, JSON.stringify(setting));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function loadLocalTransactions(): Transaction[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Transaction[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalTransactions(items: Transaction[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

function isValidColorKey(val: unknown): val is CategoryColorKey {
  return (
    typeof val === 'string' &&
    (CATEGORY_COLOR_KEYS as readonly string[]).includes(val)
  );
}

function loadLocalCategories(): CustomCategory[] {
  try {
    const raw = localStorage.getItem(LOCAL_CATEGORIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CustomCategory[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((c) => typeof c?.name === 'string' && c.name.trim().length > 0)
      .map((c) => ({
        id: typeof c.id === 'string' && c.id ? c.id : generateDocId(),
        userId: 'local',
        name: c.name.trim().slice(0, BLUEPRINT_CONSTRAINTS.categoryMaxLength),
        colorKey: isValidColorKey(c.colorKey) ? c.colorKey : 'indigo',
        createdAtMs: typeof c.createdAtMs === 'number' ? c.createdAtMs : Date.now(),
        updatedAtMs: typeof c.updatedAtMs === 'number' ? c.updatedAtMs : Date.now(),
      }));
  } catch {
    return [];
  }
}

function saveLocalCategories(items: CustomCategory[]) {
  try {
    localStorage.setItem(LOCAL_CATEGORIES_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

function generateDocId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '');
  }
  return `tx_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');

  const [cloudTransactions, setCloudTransactions] = useState<Transaction[]>([]);
  const [localTransactions, setLocalTransactions] = useState<Transaction[]>(() =>
    loadLocalTransactions()
  );
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [prefillDraft, setPrefillDraft] = useState<TransactionDraft | null>(null);

  const [cloudBudget, setCloudBudget] = useState<BudgetSetting | null>(null);
  const [hasCloudBudgetDoc, setHasCloudBudgetDoc] = useState(false);
  const [localBudget, setLocalBudget] = useState<BudgetSetting | null>(() =>
    loadLocalBudget()
  );
  const [isSavingBudget, setIsSavingBudget] = useState(false);
  const [cloudCategories, setCloudCategories] = useState<CustomCategory[]>([]);
  const [localCategories, setLocalCategories] = useState<CustomCategory[]>(() =>
    loadLocalCategories()
  );
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isDark, setIsDark] = useState<boolean>(() => loadInitialDarkMode());
  const [saveToast, setSaveToast] = useState<{
    id: number;
    heading: string;
    detail: string;
    tone: 'income' | 'expense' | 'batch';
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const triggerSaveToast = (
    heading: string,
    detail: string,
    tone: 'income' | 'expense' | 'batch'
  ) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setSaveToast({ id: Date.now(), heading, detail, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setSaveToast(null);
      toastTimerRef.current = null;
    }, 3000);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(LOCAL_THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage quota errors
    }
  }, [isDark]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setCloudTransactions([]);
        setCloudBudget(null);
        setCloudCategories([]);
        setHasCloudBudgetDoc(false);
        setIsLoadingData(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Migrate any local unsynced entries into Firestore upon verified Google login
  useEffect(() => {
    if (!authReady || !user) return;
    const pendingLocal = loadLocalTransactions();
    if (pendingLocal.length === 0) return;

    const migrate = async () => {
      const colPath = `users/${user.uid}/transactions`;
      try {
        const batch = writeBatch(db);
        for (const item of pendingLocal.slice(0, 100)) {
          const id = generateDocId();
          const ref = doc(db, colPath, id);
          const { cleaned } = sanitizeTransactionDraft({
            type: item.type,
            amount: item.amount,
            title: item.title,
            category: item.category,
            date: item.date,
            notes: item.notes || '',
            source: item.source,
          });
          const payload: Record<string, unknown> = {
            userId: user.uid,
            type: cleaned.type,
            amount: cleaned.amount,
            title: cleaned.title,
            category: cleaned.category,
            date: cleaned.date,
            source: cleaned.source,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (cleaned.notes) {
            payload.notes = cleaned.notes;
          }
          batch.set(ref, payload);
        }
        await batch.commit();
        saveLocalTransactions([]);
        setLocalTransactions([]);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, colPath);
      }
    };

    migrate();
  }, [authReady, user]);

  // Attach Firestore snapshot listener when authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    setIsLoadingData(true);

    const colPath = `users/${user.uid}/transactions`;
    const q = query(
      collection(db, colPath),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const rows: Transaction[] = snapshot.docs.map((snap) => {
          const d = snap.data();
          return {
            id: snap.id,
            userId: String(d.userId || user.uid),
            type: d.type === 'income' ? 'income' : 'expense',
            amount: Number(d.amount) || 0,
            title: String(d.title || ''),
            category: String(d.category || 'Lainnya'),
            date: String(d.date || ''),
            notes: typeof d.notes === 'string' ? d.notes : undefined,
            source:
              d.source === 'ai_image' || d.source === 'ai_text'
                ? d.source
                : 'manual',
            createdAtMs: toMillis(d.createdAt),
            updatedAtMs: toMillis(d.updatedAt),
          };
        });
        rows.sort(
          (a, b) =>
            b.date.localeCompare(a.date) || b.createdAtMs - a.createdAtMs
        );
        setCloudTransactions(rows);
        setIsLoadingData(false);
      },
      (error) => {
        setIsLoadingData(false);
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    );

    return () => unsubscribe();
  }, [authReady, user]);

  // Listen to user's monthly budget setting in Firestore (and migrate local budget if present)
  useEffect(() => {
    if (!authReady || !user) return;
    const budgetPath = `users/${user.uid}/settings/budget`;
    const budgetRef = doc(db, budgetPath);

    const unsubscribe = onSnapshot(
      budgetRef,
      async (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setHasCloudBudgetDoc(true);
          setCloudBudget({
            monthlyLimit: Number(d.monthlyLimit) || 0,
            warningThreshold: Number(d.warningThreshold) || 80,
          });
          if (loadLocalBudget()) {
            saveLocalBudget(null);
            setLocalBudget(null);
          }
        } else {
          setHasCloudBudgetDoc(false);
          setCloudBudget(null);
          const pendingBudget = loadLocalBudget();
          if (pendingBudget) {
            try {
              await setDoc(budgetRef, {
                userId: user.uid,
                monthlyLimit: pendingBudget.monthlyLimit,
                warningThreshold: pendingBudget.warningThreshold,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              saveLocalBudget(null);
              setLocalBudget(null);
            } catch (err) {
              handleFirestoreError(err, OperationType.CREATE, budgetPath);
            }
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, budgetPath);
      }
    );

    return () => unsubscribe();
  }, [authReady, user]);

  // Migrate local custom categories on sign-in & listen to user's custom categories in Firestore
  useEffect(() => {
    if (!authReady || !user) return;

    const colPath = `users/${user.uid}/categories`;
    const pendingLocal = loadLocalCategories();
    if (pendingLocal.length > 0) {
      const migrateCats = async () => {
        try {
          const batch = writeBatch(db);
          for (const item of pendingLocal.slice(0, 50)) {
            const safeId = BLUEPRINT_CONSTRAINTS.idPattern.test(item.id)
              ? item.id.slice(0, 128)
              : generateDocId();
            const safeName = item.name.trim().slice(0, BLUEPRINT_CONSTRAINTS.categoryMaxLength);
            if (!safeName) continue;
            const ref = doc(db, colPath, safeId);
            batch.set(ref, {
              userId: user.uid,
              name: safeName,
              colorKey: isValidColorKey(item.colorKey) ? item.colorKey : 'indigo',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
          saveLocalCategories([]);
          setLocalCategories([]);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, colPath);
        }
      };
      migrateCats();
    }

    const q = query(collection(db, colPath), where('userId', '==', user.uid));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const rows: CustomCategory[] = snapshot.docs.map((snap) => {
          const d = snap.data();
          return {
            id: snap.id,
            userId: String(d.userId || user.uid),
            name: String(d.name || '').trim(),
            colorKey: isValidColorKey(d.colorKey) ? d.colorKey : 'indigo',
            createdAtMs: toMillis(d.createdAt),
            updatedAtMs: toMillis(d.updatedAt),
          };
        });
        rows.sort((a, b) => a.createdAtMs - b.createdAtMs || a.name.localeCompare(b.name));
        setCloudCategories(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    );

    return () => unsubscribe();
  }, [authReady, user]);

  const budget = user ? cloudBudget : localBudget;
  const customCategories = useMemo(() => {
    const source = user ? cloudCategories : localCategories;
    const seen = new Set<string>(TRANSACTION_CATEGORIES.map((c) => c.toLowerCase()));
    const deduped: CustomCategory[] = [];
    for (const item of source) {
      const key = item.name.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      deduped.push(item);
    }
    return deduped;
  }, [user, cloudCategories, localCategories]);

  const transactions = useMemo(() => {
    const source = user ? cloudTransactions : localTransactions;
    return [...source].sort(
      (a, b) => b.date.localeCompare(a.date) || b.createdAtMs - a.createdAtMs
    );
  }, [user, cloudTransactions, localTransactions]);

  const metrics = useMemo(() => {
    const currentMonth = getTodayIso().slice(0, 7);
    let totalIncome = 0;
    let totalExpense = 0;
    let monthIncome = 0;
    let monthExpense = 0;

    for (const tx of transactions) {
      if (tx.type === 'income') {
        totalIncome += tx.amount;
        if (tx.date.startsWith(currentMonth)) monthIncome += tx.amount;
      } else {
        totalExpense += tx.amount;
        if (tx.date.startsWith(currentMonth)) monthExpense += tx.amount;
      }
    }

    return {
      netBalance: totalIncome - totalExpense,
      monthIncome,
      monthExpense,
    };
  }, [transactions]);

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Gagal masuk dengan Google. Coba ulangi.'
      );
    }
  };

  const handleSignOut = async () => {
    setEditingTx(null);
    await signOutUser();
  };

  const handleSaveBudget = async (setting: BudgetSetting) => {
    setIsSavingBudget(true);
    try {
      if (user) {
        const budgetPath = `users/${user.uid}/settings/budget`;
        const budgetRef = doc(db, budgetPath);
        if (hasCloudBudgetDoc) {
          try {
            await updateDoc(budgetRef, {
              monthlyLimit: setting.monthlyLimit,
              warningThreshold: setting.warningThreshold,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, budgetPath);
          }
        } else {
          try {
            await setDoc(budgetRef, {
              userId: user.uid,
              monthlyLimit: setting.monthlyLimit,
              warningThreshold: setting.warningThreshold,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, budgetPath);
          }
        }
      } else {
        setLocalBudget(setting);
        saveLocalBudget(setting);
      }
    } finally {
      setIsSavingBudget(false);
    }
  };

  const handleDeleteBudget = async () => {
    setIsSavingBudget(true);
    try {
      if (user) {
        const budgetPath = `users/${user.uid}/settings/budget`;
        try {
          await deleteDoc(doc(db, budgetPath));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, budgetPath);
        }
      } else {
        setLocalBudget(null);
        saveLocalBudget(null);
      }
    } finally {
      setIsSavingBudget(false);
    }
  };

  const handleAddCategory = async (
    rawName: string,
    colorKey: CategoryColorKey
  ): Promise<CustomCategory> => {
    const cleanName = rawName.trim().slice(0, BLUEPRINT_CONSTRAINTS.categoryMaxLength);
    if (!cleanName) {
      throw new Error('Nama kategori wajib diisi.');
    }
    const normalized = cleanName.toLowerCase();
    const isDuplicateDefault = TRANSACTION_CATEGORIES.some(
      (c) => c.toLowerCase() === normalized
    );
    const isDuplicateCustom = customCategories.some(
      (c) => c.name.trim().toLowerCase() === normalized
    );
    if (isDuplicateDefault || isDuplicateCustom) {
      throw new Error(`Kategori "${cleanName}" sudah ada.`);
    }

    const id = generateDocId();
    const safeColor: CategoryColorKey = isValidColorKey(colorKey) ? colorKey : 'indigo';
    const now = Date.now();

    if (user) {
      const docPath = `users/${user.uid}/categories/${id}`;
      try {
        await setDoc(doc(db, docPath), {
          userId: user.uid,
          name: cleanName,
          colorKey: safeColor,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, docPath);
      }
      const created: CustomCategory = {
        id,
        userId: user.uid,
        name: cleanName,
        colorKey: safeColor,
        createdAtMs: now,
        updatedAtMs: now,
      };
      triggerSaveToast('Kategori Ditambahkan', cleanName, 'income');
      return created;
    }

    const created: CustomCategory = {
      id,
      userId: 'local',
      name: cleanName,
      colorKey: safeColor,
      createdAtMs: now,
      updatedAtMs: now,
    };
    const nextList = [...localCategories, created];
    setLocalCategories(nextList);
    saveLocalCategories(nextList);
    triggerSaveToast('Kategori Ditambahkan', cleanName, 'income');
    return created;
  };

  const handleDeleteCategory = async (cat: CustomCategory) => {
    if (user) {
      const docPath = `users/${user.uid}/categories/${cat.id}`;
      try {
        await deleteDoc(doc(db, docPath));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, docPath);
      }
    } else {
      const nextList = localCategories.filter((item) => item.id !== cat.id);
      setLocalCategories(nextList);
      saveLocalCategories(nextList);
    }
    triggerSaveToast('Kategori Dihapus', cat.name, 'expense');
  };

  const handleSaveSingle = async (
    draft: TransactionDraft,
    editingId?: string
  ) => {
    const { valid, error, cleaned } = sanitizeTransactionDraft(draft);
    if (!valid) {
      throw new Error(error || 'Data transaksi tidak valid.');
    }

    setIsSaving(true);
    try {
      if (user) {
        const colPath = `users/${user.uid}/transactions`;
        if (editingId) {
          const docRef = doc(db, colPath, editingId);
          const updatePayload: Record<string, unknown> = {
            type: cleaned.type,
            amount: cleaned.amount,
            title: cleaned.title,
            category: cleaned.category,
            date: cleaned.date,
            notes: cleaned.notes || '',
            updatedAt: serverTimestamp(),
          };
          try {
            await updateDoc(docRef, updatePayload);
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, `${colPath}/${editingId}`);
          }
        } else {
          const id = generateDocId();
          const docRef = doc(db, colPath, id);
          const createPayload: Record<string, unknown> = {
            userId: user.uid,
            type: cleaned.type,
            amount: cleaned.amount,
            title: cleaned.title,
            category: cleaned.category,
            date: cleaned.date,
            source: cleaned.source,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (cleaned.notes) {
            createPayload.notes = cleaned.notes;
          }
          try {
            await setDoc(docRef, createPayload);
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, `${colPath}/${id}`);
          }
        }
      } else {
        const now = Date.now();
        let nextList: Transaction[];
        if (editingId) {
          nextList = localTransactions.map((tx) =>
            tx.id === editingId
              ? {
                  ...tx,
                  type: cleaned.type,
                  amount: cleaned.amount,
                  title: cleaned.title,
                  category: cleaned.category,
                  date: cleaned.date,
                  notes: cleaned.notes || undefined,
                  updatedAtMs: now,
                }
              : tx
          );
        } else {
          const newItem: Transaction = {
            id: generateDocId(),
            userId: 'local',
            type: cleaned.type,
            amount: cleaned.amount,
            title: cleaned.title,
            category: cleaned.category,
            date: cleaned.date,
            notes: cleaned.notes || undefined,
            source: cleaned.source,
            createdAtMs: now,
            updatedAtMs: now,
          };
          nextList = [newItem, ...localTransactions];
        }
        setLocalTransactions(nextList);
        saveLocalTransactions(nextList);
      }
      setPrefillDraft(null);
      triggerSaveToast(
        editingId ? 'Transaksi Diperbarui!' : 'Transaksi Tersimpan!',
        `${cleaned.title} · ${cleaned.type === 'income' ? '+' : '-'}${formatIDR(cleaned.amount)}`,
        cleaned.type
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveBatch = async (drafts: TransactionDraft[]) => {
    const validated = drafts
      .map((d) => sanitizeTransactionDraft(d))
      .filter((r) => r.valid)
      .map((r) => r.cleaned);

    if (validated.length === 0) {
      throw new Error('Tidak ada transaksi valid untuk disimpan.');
    }

    setIsSaving(true);
    try {
      if (user) {
        const colPath = `users/${user.uid}/transactions`;
        const batch = writeBatch(db);
        for (const item of validated) {
          const id = generateDocId();
          const ref = doc(db, colPath, id);
          const payload: Record<string, unknown> = {
            userId: user.uid,
            type: item.type,
            amount: item.amount,
            title: item.title,
            category: item.category,
            date: item.date,
            source: item.source,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (item.notes) {
            payload.notes = item.notes;
          }
          batch.set(ref, payload);
        }
        try {
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, colPath);
        }
      } else {
        const now = Date.now();
        const created: Transaction[] = validated.map((item, idx) => ({
          id: generateDocId(),
          userId: 'local',
          type: item.type,
          amount: item.amount,
          title: item.title,
          category: item.category,
          date: item.date,
          notes: item.notes || undefined,
          source: item.source,
          createdAtMs: now + idx,
          updatedAtMs: now + idx,
        }));
        const nextList = [...created, ...localTransactions];
        setLocalTransactions(nextList);
        saveLocalTransactions(nextList);
      }
      const batchTotal = validated.reduce((sum, tx) => sum + tx.amount, 0);
      triggerSaveToast(
        `${validated.length} Transaksi Tersimpan!`,
        `Total nominal tercatat ${formatIDR(batchTotal)}`,
        'batch'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (tx: Transaction) => {
    if (user) {
      const docPath = `users/${user.uid}/transactions/${tx.id}`;
      try {
        await deleteDoc(doc(db, docPath));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, docPath);
      }
    } else {
      const nextList = localTransactions.filter((item) => item.id !== tx.id);
      setLocalTransactions(nextList);
      saveLocalTransactions(nextList);
    }
    if (editingTx?.id === tx.id) {
      setEditingTx(null);
    }
  };

  const handleEditSelect = (tx: Transaction) => {
    setEditingTx(tx);
    setActiveView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (view: ActiveView) => {
    setActiveView(view);
    if (window.scrollY > 80) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleQuickAddShortcut = () => {
    setEditingTx(null);
    setActiveView('home');
    window.setTimeout(() => {
      const formEl = document.getElementById('quick-tx-form');
      if (formEl) {
        formEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      const amountInput = document.getElementById('tx-amount') as HTMLInputElement | null;
      amountInput?.focus({ preventScroll: true });
    }, 80);
  };

  const navItems: Array<{
    id: ActiveView;
    label: string;
    icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  }> = [
    { id: 'home', label: 'Beranda', icon: Home },
    { id: 'history', label: 'Riwayat', icon: History },
    { id: 'summary', label: 'Ringkasan', icon: PieChart },
    { id: 'whatsapp', label: 'WA', icon: MessageCircle },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#f7f8fc] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
        {/* Top Bar Contract: Brand wordmark — Nav links — Primary Actions */}
        <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-20 transition-colors">
          <div className="h-1 bg-gradient-to-r from-indigo-600 via-violet-500 via-sky-500 to-emerald-500" />
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => handleNavigate('home')}
              className="text-lg font-display font-bold tracking-tight text-indigo-700 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 transition-colors whitespace-nowrap shrink-0"
            >
              BukuKas
            </button>

          <nav
            aria-label="Navigasi Utama"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => handleNavigate(nav.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeView === nav.id
                    ? nav.id === 'whatsapp'
                      ? 'border-emerald-600 dark:border-emerald-400 text-emerald-700 dark:text-emerald-400 font-semibold'
                      : 'border-indigo-600 dark:border-indigo-400 text-indigo-700 dark:text-indigo-300 font-semibold'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {nav.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              title={isDark ? 'Mode Terang' : 'Mode Gelap'}
              className="min-h-[38px] min-w-[38px] px-2.5 py-1.5 text-slate-600 dark:text-amber-300 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-slate-600 rounded-lg inline-flex items-center justify-center transition-colors shrink-0"
            >
              {isDark ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="min-h-[38px] px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <span className="max-w-[120px] truncate">
                  {user.displayName || user.email}
                </span>
                <LogOut className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="min-h-[38px] px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Masuk Google</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main
        className={`flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pb-24 ${
          activeView === 'summary' ? 'pt-4 sm:pt-5 space-y-4' : 'pt-6 sm:pt-8 space-y-6'
        }`}
      >
        {/* Sync / Auth Notice when in Local Preview */}
        {authReady && !user && (
          <div className="bg-gradient-to-r from-indigo-50 via-sky-50 to-emerald-50 dark:from-indigo-950/50 dark:via-sky-950/30 dark:to-emerald-950/30 border border-indigo-200 dark:border-indigo-800/70 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              Data tersimpan sementara di browser ini. Masuk dengan Google untuk sinkronisasi otomatis ke cloud antar perangkat.
            </p>
            <button
              type="button"
              onClick={handleSignIn}
              className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:text-indigo-900 dark:hover:text-indigo-200 hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              Masuk & Sinkronkan
            </button>
          </div>
        )}

        {authError && (
          <p
            role="alert"
            className="text-sm text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl px-4 py-3"
          >
            {authError}
          </p>
        )}

        {/* Floating Save Confirmation Toast */}
        <AnimatePresence>
          {saveToast && (
            <motion.div
              key={saveToast.id}
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: -18, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 400, damping: 24 }}
              className="fixed top-20 left-1/2 -translate-x-1/2 z-40 pointer-events-none w-[calc(100%-2rem)] max-w-sm"
            >
              <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-emerald-200 dark:border-emerald-800 rounded-2xl px-4 py-3 shadow-lg shadow-emerald-950/10 dark:shadow-black/40 flex items-center gap-3">
                <div className="relative flex items-center justify-center shrink-0">
                  <motion.span
                    initial={{ scale: 0.7, opacity: 0.8 }}
                    animate={{ scale: 1.85, opacity: 0 }}
                    transition={{ duration: 0.65, ease: 'easeOut' }}
                    className="absolute w-9 h-9 rounded-full bg-emerald-400/50 dark:bg-emerald-500/40"
                  />
                  <motion.div
                    initial={{ scale: 0, rotate: -45 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 460, damping: 18 }}
                    className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center relative"
                  >
                    <Check className="w-5 h-5" aria-hidden="true" />
                  </motion.div>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {saveToast.heading}
                  </p>
                  <p className="text-xs font-mono text-emerald-700 dark:text-emerald-400 truncate mt-0.5">
                    {saveToast.detail}
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Compact Single-Row Metric Strip: Saldo, Masuk, Keluar */}
        <section
          aria-label="Ringkasan Saldo"
          className="grid grid-cols-3 divide-x divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900"
        >
          <div className="bg-gradient-to-br from-indigo-600 via-indigo-600 to-blue-600 dark:from-indigo-700 dark:via-indigo-700 dark:to-blue-800 text-white px-2.5 py-2.5 sm:px-4 sm:py-3.5 flex items-center justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-medium text-indigo-100 truncate">
                Saldo<span className="hidden sm:inline"> Bersih</span>
              </p>
              <p
                title={formatIDR(metrics.netBalance)}
                className="mt-0.5 text-xs sm:text-lg lg:text-xl font-mono tabular-nums font-semibold text-white truncate"
              >
                {formatIDR(metrics.netBalance)}
              </p>
            </div>
            <div className="hidden sm:flex w-9 h-9 rounded-lg bg-white/15 items-center justify-center shrink-0">
              <Wallet className="w-4 h-4 text-white" aria-hidden="true" />
            </div>
          </div>

          <div className="bg-emerald-50/80 dark:bg-emerald-950/35 px-2.5 py-2.5 sm:px-4 sm:py-3.5 flex items-center justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-medium text-emerald-800 dark:text-emerald-300 truncate">
                Masuk<span className="hidden sm:inline"> Bulan Ini</span>
              </p>
              <p
                title={`+ ${formatIDR(metrics.monthIncome)}`}
                className="mt-0.5 text-xs sm:text-lg lg:text-xl font-mono tabular-nums font-semibold text-emerald-800 dark:text-emerald-300 truncate"
              >
                + {formatIDR(metrics.monthIncome)}
              </p>
            </div>
            <div className="hidden sm:flex w-9 h-9 rounded-lg bg-emerald-600 text-white items-center justify-center shrink-0">
              <ArrowDownLeft className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>

          <div className="bg-rose-50/80 dark:bg-rose-950/35 px-2.5 py-2.5 sm:px-4 sm:py-3.5 flex items-center justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-medium text-rose-800 dark:text-rose-300 truncate">
                Keluar<span className="hidden sm:inline"> Bulan Ini</span>
              </p>
              <p
                title={`- ${formatIDR(metrics.monthExpense)}`}
                className="mt-0.5 text-xs sm:text-lg lg:text-xl font-mono tabular-nums font-semibold text-rose-800 dark:text-rose-300 truncate"
              >
                - {formatIDR(metrics.monthExpense)}
              </p>
            </div>
            <div className="hidden sm:flex w-9 h-9 rounded-lg bg-rose-600 text-white items-center justify-center shrink-0">
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
        </section>

        <motion.div
          key={activeView}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-6"
        >
          {activeView === 'home' && (
            <>
              <BudgetProgressCard
                budget={budget}
                monthExpense={metrics.monthExpense}
                onSaveBudget={handleSaveBudget}
                onDeleteBudget={handleDeleteBudget}
                isSaving={isSavingBudget}
              />

              {/* Two-Column Core Workspace: Quick Manual Form + AI Photo/Text Scanner */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
                <QuickEntryForm
                  editingTx={editingTx}
                  prefillDraft={prefillDraft}
                  customCategories={customCategories}
                  onOpenCategoryManager={() => setIsCategoryModalOpen(true)}
                  onCancelEdit={() => setEditingTx(null)}
                  onSubmit={handleSaveSingle}
                  isSaving={isSaving}
                />

                <AiScannerPanel
                  customCategories={customCategories}
                  onApplySingleToForm={(draft) => {
                    setEditingTx(null);
                    setPrefillDraft(draft);
                  }}
                  onSaveDrafts={handleSaveBatch}
                  isSaving={isSaving}
                />
              </div>

              <TransactionTable
                transactions={transactions}
                customCategories={customCategories}
                isLoading={isLoadingData}
                compact
                onEdit={handleEditSelect}
                onDelete={handleDelete}
                onViewAll={() => handleNavigate('history')}
                onOpenWhatsApp={() => handleNavigate('whatsapp')}
              />
            </>
          )}

          {activeView === 'history' && (
            <TransactionTable
              transactions={transactions}
              customCategories={customCategories}
              isLoading={isLoadingData}
              onEdit={handleEditSelect}
              onDelete={handleDelete}
              onOpenWhatsApp={() => handleNavigate('whatsapp')}
              onOpenCategoryManager={() => setIsCategoryModalOpen(true)}
            />
          )}

          {activeView === 'summary' && (
            <SummaryView
              transactions={transactions}
              customCategories={customCategories}
              onGoHome={() => handleNavigate('home')}
              isDark={isDark}
            />
          )}

          {activeView === 'whatsapp' && (
            <WhatsAppReportPanel
              transactions={transactions}
              onGoHome={() => handleNavigate('home')}
            />
          )}
        </motion.div>
      </main>

      <CategoryManagerModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        customCategories={customCategories}
        transactions={transactions}
        onAddCategory={handleAddCategory}
        onDeleteCategory={handleDeleteCategory}
      />

      {/* Bottom Icon Navigation Bar (Mobile Full Bar + Desktop Centered Dock) */}
      <nav
        aria-label="Navigasi Bawah"
        className="fixed bottom-0 left-0 right-0 md:bottom-4 md:left-1/2 md:-translate-x-1/2 md:right-auto z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t md:border border-slate-200 dark:border-slate-800 md:rounded-2xl md:shadow-lg md:shadow-slate-900/10 dark:md:shadow-black/40 px-2 py-1 md:px-2 md:py-1.5 transition-colors"
      >
        <div className="grid grid-cols-5 md:flex md:items-center gap-1 items-center">
          {navItems.slice(0, 2).map((nav) => {
            const Icon = nav.icon;
            const isActive = activeView === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => handleNavigate(nav.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative min-h-[48px] md:min-h-[42px] px-1.5 md:px-3.5 py-1.5 rounded-xl flex flex-col md:flex-row items-center justify-center gap-0.5 md:gap-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-indigo-700 dark:text-indigo-300 font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="bottomNavHighlight"
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 -z-10"
                  />
                )}
                <Icon className="w-5 h-5 md:w-4 md:h-4 shrink-0" aria-hidden={true} />
                <span className="text-[10px] sm:text-[11px] md:text-xs tracking-tight leading-none">
                  {nav.label}
                </span>
              </button>
            );
          })}

          {/* Centered Quick-Add Transaction Icon Button */}
          <div className="flex items-center justify-center md:px-1">
            <motion.button
              type="button"
              onClick={handleQuickAddShortcut}
              whileTap={{ scale: 0.92 }}
              aria-label="Tambah transaksi cepat"
              title="Tambah Transaksi Cepat"
              className="w-11 h-11 md:w-10 md:h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-emerald-600 hover:from-indigo-700 hover:to-emerald-700 text-white shadow-md shadow-indigo-600/25 flex items-center justify-center transition-colors shrink-0"
            >
              <Plus className="w-5 h-5" aria-hidden={true} />
            </motion.button>
          </div>

          {navItems.slice(2).map((nav) => {
            const Icon = nav.icon;
            const isActive = activeView === nav.id;
            const activeColors =
              nav.id === 'whatsapp'
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-indigo-700 dark:text-indigo-300';
            const activePillBg =
              nav.id === 'whatsapp'
                ? 'bg-emerald-50 dark:bg-emerald-950/70'
                : 'bg-indigo-50 dark:bg-indigo-950/70';

            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => handleNavigate(nav.id)}
                aria-current={isActive ? 'page' : undefined}
                title={nav.id === 'whatsapp' ? 'Laporan WhatsApp' : nav.label}
                className={`relative min-h-[48px] md:min-h-[42px] px-1.5 md:px-3.5 py-1.5 rounded-xl flex flex-col md:flex-row items-center justify-center gap-0.5 md:gap-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? `${activeColors} font-semibold`
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="bottomNavHighlight"
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className={`absolute inset-0 rounded-xl ${activePillBg} -z-10`}
                  />
                )}
                <Icon className="w-5 h-5 md:w-4 md:h-4 shrink-0" aria-hidden={true} />
                <span className="text-[10px] sm:text-[11px] md:text-xs tracking-tight leading-none">
                  {nav.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
    </MotionConfig>
  );
}
