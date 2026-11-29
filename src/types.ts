export type TransactionType = 'deposit' | 'expense';
export type PaymentMode = 'UPI' | 'Cash';
export type SyncStatus = 'pending' | 'synced';
export type TabKey = 'home' | 'calendar' | 'analytics' | 'settings';

export interface Category {
  id: string;
  name: string;
  shortName: string;
  icon: string;
  color: string;
  isDefault: boolean;
  updatedAt: string;
  syncStatus: SyncStatus;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  categoryId: string | null;
  note: string;
  paymentMode: PaymentMode;
  txDate: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
  isDeleted: boolean;
}

export interface BudgetSettings {
  currency: string;
  lowBalanceThreshold: number;
  dailySpendLimit: number;
  updatedAt: string;
}

export interface DaySummary {
  date: string;
  dayOfMonth: number;
  inCurrentMonth: boolean;
  deposited: number;
  spent: number;
  openingWallet: number;
  closingWallet: number;
  transactions: Transaction[];
}

export interface WeekSummary {
  weekNumber: number;
  label: string;
  startDate: string;
  endDate: string;
  deposited: number;
  spent: number;
  net: number;
  endWallet: number;
}

export interface CategoryBreakdownItem {
  category: Category;
  total: number;
  count: number;
  percentage: number;
}

export interface WalletOverview {
  currentBalance: number;
  totalDeposited: number;
  totalSpent: number;
  todaySpent: number;
  lastDeposit: Transaction | null;
  daysSinceLastDeposit: number | null;
  spentSinceLastDeposit: number;
  isLowBalance: boolean;
  isOverDailyLimit: boolean;
}
