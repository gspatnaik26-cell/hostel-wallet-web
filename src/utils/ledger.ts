import type {
  BudgetSettings,
  Category,
  CategoryBreakdownItem,
  DaySummary,
  Transaction,
  WalletOverview,
  WeekSummary,
} from '../types';

export function formatINR(amount: number): string {
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(abs);
  return `${amount < 0 ? '-' : ''}₹${formatted}`;
}

export function formatCompactINR(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 100000) {
    return `${sign}₹${(abs / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  }
  if (abs >= 1000) {
    return `${sign}₹${(abs / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return `${sign}₹${Math.round(abs)}`;
}

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function shiftISODate(iso: string, deltaDays: number): string {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + deltaDays);
  return toISODate(date);
}

export function daysBetween(fromISO: string, toISO: string): number {
  const from = parseISODate(fromISO);
  const to = parseISODate(toISO);
  return Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatMonthTitle(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatDisplayDate(iso: string): string {
  const today = todayISO();
  if (iso === today) return 'Today';
  if (iso === shiftISODate(today, -1)) return 'Yesterday';
  return parseISODate(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function createId(prefix = 'tx'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function computeWalletOverview(
  transactions: Transaction[],
  settings: BudgetSettings
): WalletOverview {
  const active = transactions.filter((t) => !t.isDeleted);
  const today = todayISO();

  let totalDeposited = 0;
  let totalSpent = 0;
  let todaySpent = 0;
  const deposits: Transaction[] = [];

  for (const tx of active) {
    if (tx.type === 'deposit') {
      totalDeposited += tx.amount;
      deposits.push(tx);
    } else {
      totalSpent += tx.amount;
      if (tx.txDate === today) {
        todaySpent += tx.amount;
      }
    }
  }

  deposits.sort((a, b) => {
    if (a.txDate !== b.txDate) return b.txDate.localeCompare(a.txDate);
    return b.createdAt.localeCompare(a.createdAt);
  });

  const lastDeposit = deposits[0] ?? null;
  const daysSinceLastDeposit = lastDeposit
    ? Math.max(0, daysBetween(lastDeposit.txDate, today))
    : null;

  let spentSinceLastDeposit = 0;
  if (lastDeposit) {
    for (const tx of active) {
      if (tx.type === 'expense' && tx.txDate >= lastDeposit.txDate) {
        spentSinceLastDeposit += tx.amount;
      }
    }
  }

  const currentBalance = totalDeposited - totalSpent;

  return {
    currentBalance,
    totalDeposited,
    totalSpent,
    todaySpent,
    lastDeposit,
    daysSinceLastDeposit,
    spentSinceLastDeposit,
    isLowBalance: currentBalance <= settings.lowBalanceThreshold,
    isOverDailyLimit: settings.dailySpendLimit > 0 && todaySpent > settings.dailySpendLimit,
  };
}

export function buildMonthCalendar(
  transactions: Transaction[],
  year: number,
  monthIndex: number
): {
  cells: DaySummary[];
  weeks: WeekSummary[];
  monthDeposited: number;
  monthSpent: number;
  monthOpeningWallet: number;
  monthClosingWallet: number;
} {
  const active = transactions.filter((t) => !t.isDeleted);
  const monthStart = toISODate(new Date(year, monthIndex, 1));
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const monthEnd = toISODate(new Date(year, monthIndex, daysInMonth));

  const byDate = new Map<string, Transaction[]>();
  let balanceBeforeMonth = 0;

  for (const tx of active) {
    if (tx.txDate < monthStart) {
      balanceBeforeMonth += tx.type === 'deposit' ? tx.amount : -tx.amount;
    } else if (tx.txDate <= monthEnd) {
      const list = byDate.get(tx.txDate) ?? [];
      list.push(tx);
      byDate.set(tx.txDate, list);
    }
  }

  const firstWeekday = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const totalGridCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

  const monthDayMap = new Map<string, DaySummary>();
  let runningWallet = balanceBeforeMonth;
  let monthDeposited = 0;
  let monthSpent = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const iso = toISODate(new Date(year, monthIndex, day));
    const dayTx = (byDate.get(iso) ?? []).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    let deposited = 0;
    let spent = 0;
    for (const tx of dayTx) {
      if (tx.type === 'deposit') deposited += tx.amount;
      else spent += tx.amount;
    }
    const openingWallet = runningWallet;
    const closingWallet = openingWallet + deposited - spent;
    runningWallet = closingWallet;
    monthDeposited += deposited;
    monthSpent += spent;

    monthDayMap.set(iso, {
      date: iso,
      dayOfMonth: day,
      inCurrentMonth: true,
      deposited,
      spent,
      openingWallet,
      closingWallet,
      transactions: dayTx,
    });
  }

  const cells: DaySummary[] = [];
  const gridStartDate = new Date(year, monthIndex, 1 - firstWeekday);

  for (let i = 0; i < totalGridCells; i++) {
    const cellDate = new Date(
      gridStartDate.getFullYear(),
      gridStartDate.getMonth(),
      gridStartDate.getDate() + i
    );
    const iso = toISODate(cellDate);
    const existing = monthDayMap.get(iso);
    if (existing) {
      cells.push(existing);
    } else {
      cells.push({
        date: iso,
        dayOfMonth: cellDate.getDate(),
        inCurrentMonth: false,
        deposited: 0,
        spent: 0,
        openingWallet: 0,
        closingWallet: 0,
        transactions: [],
      });
    }
  }

  const weeks: WeekSummary[] = [];
  for (let w = 0; w < cells.length / 7; w++) {
    const row = cells.slice(w * 7, w * 7 + 7).filter((c) => c.inCurrentMonth);
    if (row.length === 0) continue;
    const deposited = row.reduce((sum, d) => sum + d.deposited, 0);
    const spent = row.reduce((sum, d) => sum + d.spent, 0);
    const first = row[0];
    const last = row[row.length - 1];
    weeks.push({
      weekNumber: w + 1,
      label: `Week ${w + 1} (${first.dayOfMonth}–${last.dayOfMonth})`,
      startDate: first.date,
      endDate: last.date,
      deposited,
      spent,
      net: deposited - spent,
      endWallet: last.closingWallet,
    });
  }

  return {
    cells,
    weeks,
    monthDeposited,
    monthSpent,
    monthOpeningWallet: balanceBeforeMonth,
    monthClosingWallet: runningWallet,
  };
}

export function computeCategoryBreakdown(
  transactions: Transaction[],
  categories: Category[],
  fromISO?: string,
  toISO?: string
): { items: CategoryBreakdownItem[]; totalSpent: number } {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const totals = new Map<string, { total: number; count: number }>();
  let totalSpent = 0;

  for (const tx of transactions) {
    if (tx.isDeleted || tx.type !== 'expense') continue;
    if (fromISO && tx.txDate < fromISO) continue;
    if (toISO && tx.txDate > toISO) continue;
    const catId = tx.categoryId && catMap.has(tx.categoryId) ? tx.categoryId : 'misc';
    const current = totals.get(catId) ?? { total: 0, count: 0 };
    current.total += tx.amount;
    current.count += 1;
    totals.set(catId, current);
    totalSpent += tx.amount;
  }

  const items: CategoryBreakdownItem[] = categories.map((cat) => {
    const entry = totals.get(cat.id) ?? { total: 0, count: 0 };
    return {
      category: cat,
      total: entry.total,
      count: entry.count,
      percentage: totalSpent > 0 ? Math.round((entry.total / totalSpent) * 100) : 0,
    };
  });

  items.sort((a, b) => b.total - a.total);
  return { items, totalSpent };
}
