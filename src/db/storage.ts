import { CUSTOM_CATEGORY_COLORS, DEFAULT_CATEGORIES } from '../constants/categories';
import type {
  BudgetSettings,
  Category,
  PaymentMode,
  Transaction,
  TransactionType,
} from '../types';
import { createId, toISODate } from '../utils/ledger';

const CATEGORIES_KEY = 'hw_web_categories';
const TRANSACTIONS_KEY = 'hw_web_transactions';
const SETTINGS_KEY = 'hw_web_settings';

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export function loadCategories(): Category[] {
  const existing = readJSON<Category[]>(CATEGORIES_KEY, []);
  if (existing.length > 0) return existing;

  const now = new Date().toISOString();
  const seeded: Category[] = DEFAULT_CATEGORIES.map((c) => ({
    ...c,
    updatedAt: now,
    syncStatus: 'pending',
  }));
  writeJSON(CATEGORIES_KEY, seeded);
  return seeded;
}

export function saveCategories(categories: Category[]): void {
  writeJSON(CATEGORIES_KEY, categories);
}

export function addCustomCategory(name: string): Category {
  const categories = loadCategories();
  const now = new Date().toISOString();
  const cleanName = name.trim();
  const shortName = cleanName.length > 14 ? `${cleanName.slice(0, 13)}…` : cleanName;
  const cat: Category = {
    id: createId('cat'),
    name: cleanName,
    shortName,
    icon: 'pricetag-outline',
    color: CUSTOM_CATEGORY_COLORS[categories.length % CUSTOM_CATEGORY_COLORS.length],
    isDefault: false,
    updatedAt: now,
    syncStatus: 'pending',
  };
  saveCategories([...categories, cat]);
  return cat;
}

export function loadTransactions(includeDeleted = false): Transaction[] {
  const all = readJSON<Transaction[]>(TRANSACTIONS_KEY, []).sort((a, b) => {
    if (a.txDate !== b.txDate) return b.txDate.localeCompare(a.txDate);
    return b.createdAt.localeCompare(a.createdAt);
  });
  return includeDeleted ? all : all.filter((t) => !t.isDeleted);
}

export function saveTransactions(transactions: Transaction[]): void {
  writeJSON(TRANSACTIONS_KEY, transactions);
}

export interface AddTransactionInput {
  type: TransactionType;
  amount: number;
  categoryId: string | null;
  note: string;
  paymentMode: PaymentMode;
  txDate: string;
}

export function addTransaction(input: AddTransactionInput): Transaction {
  const all = loadTransactions(true);
  const now = new Date().toISOString();
  const tx: Transaction = {
    id: createId(input.type === 'deposit' ? 'dep' : 'exp'),
    type: input.type,
    amount: input.amount,
    categoryId: input.type === 'deposit' ? null : input.categoryId,
    note: input.note.trim(),
    paymentMode: input.paymentMode,
    txDate: input.txDate,
    createdAt: now,
    updatedAt: now,
    syncStatus: 'pending',
    isDeleted: false,
  };
  saveTransactions([tx, ...all]);
  return tx;
}

export function softDeleteTransaction(id: string): void {
  const now = new Date().toISOString();
  const all = loadTransactions(true).map((tx) =>
    tx.id === id
      ? { ...tx, isDeleted: true, updatedAt: now, syncStatus: 'pending' as const }
      : tx
  );
  saveTransactions(all);
}

export function loadBudgetSettings(): BudgetSettings {
  return readJSON<BudgetSettings>(SETTINGS_KEY, {
    currency: 'INR',
    lowBalanceThreshold: 500,
    dailySpendLimit: 300,
    updatedAt: new Date().toISOString(),
  });
}

export function updateBudgetSettings(
  lowBalanceThreshold: number,
  dailySpendLimit: number
): BudgetSettings {
  const next: BudgetSettings = {
    currency: 'INR',
    lowBalanceThreshold,
    dailySpendLimit,
    updatedAt: new Date().toISOString(),
  };
  writeJSON(SETTINGS_KEY, next);
  return next;
}

export function getPendingSyncCount(): number {
  const pendingCats = loadCategories().filter((c) => c.syncStatus === 'pending').length;
  const pendingTx = loadTransactions(true).filter((t) => t.syncStatus === 'pending').length;
  return pendingCats + pendingTx;
}

export function clearAllTransactions(): void {
  const now = new Date().toISOString();
  const cleared = loadTransactions(true).map((tx) => ({
    ...tx,
    isDeleted: true,
    updatedAt: now,
    syncStatus: 'pending' as const,
  }));
  saveTransactions(cleared);
}

export function seedSampleHostelData(): void {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const maxDay = today.getDate();

  const dateFor = (day: number) =>
    toISODate(new Date(year, month, Math.min(Math.max(1, day), maxDay)));

  const samples: AddTransactionInput[] = [
    {
      type: 'deposit',
      amount: 3500,
      categoryId: null,
      note: 'Dad sent via UPI (1st allowance)',
      paymentMode: 'UPI',
      txDate: dateFor(1),
    },
    {
      type: 'expense',
      amount: 120,
      categoryId: 'mess-food',
      note: 'Canteen dinner + tea',
      paymentMode: 'UPI',
      txDate: dateFor(1),
    },
    {
      type: 'expense',
      amount: 80,
      categoryId: 'fruits',
      note: 'Bananas & apples',
      paymentMode: 'Cash',
      txDate: dateFor(2),
    },
    {
      type: 'expense',
      amount: 60,
      categoryId: 'travel',
      note: 'Auto to college',
      paymentMode: 'UPI',
      txDate: dateFor(3),
    },
    {
      type: 'expense',
      amount: 145,
      categoryId: 'stationery',
      note: 'Lab record + printouts',
      paymentMode: 'UPI',
      txDate: dateFor(5),
    },
    {
      type: 'expense',
      amount: 299,
      categoryId: 'recharge',
      note: 'Monthly mobile pack',
      paymentMode: 'UPI',
      txDate: dateFor(7),
    },
    {
      type: 'expense',
      amount: 350,
      categoryId: 'outing',
      note: 'Friends evening snacks',
      paymentMode: 'UPI',
      txDate: dateFor(10),
    },
    {
      type: 'expense',
      amount: 110,
      categoryId: 'misc',
      note: 'Laundry & soap',
      paymentMode: 'Cash',
      txDate: dateFor(12),
    },
  ];

  if (maxDay >= 15) {
    samples.push(
      {
        type: 'deposit',
        amount: 2500,
        categoryId: null,
        note: 'Dad sent mid-month transfer',
        paymentMode: 'UPI',
        txDate: dateFor(15),
      },
      {
        type: 'expense',
        amount: 160,
        categoryId: 'mess-food',
        note: 'Special biryani night',
        paymentMode: 'UPI',
        txDate: dateFor(15),
      },
      {
        type: 'expense',
        amount: 95,
        categoryId: 'fruits',
        note: 'Pomegranate & oranges',
        paymentMode: 'UPI',
        txDate: dateFor(18),
      },
      {
        type: 'expense',
        amount: 90,
        categoryId: 'travel',
        note: 'Bus pass top-up',
        paymentMode: 'Cash',
        txDate: dateFor(Math.min(maxDay, 21)),
      }
    );
  }

  for (const item of samples) {
    addTransaction(item);
  }
}
