import {
  AlertCircle,
  ArrowDownCircle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudUpload,
  Home,
  PieChart,
  PlusCircle,
  MinusCircle,
  Settings,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CategoryIcon } from './components/CategoryIcon';
import { TransactionModal } from './components/TransactionModal';
import {
  addCustomCategory,
  addTransaction,
  clearAllTransactions,
  getPendingSyncCount,
  loadBudgetSettings,
  loadCategories,
  loadTransactions,
  seedSampleHostelData,
  softDeleteTransaction,
  updateBudgetSettings,
} from './db/storage';
import {
  getSupabaseClient,
  getSupabaseConfig,
  saveSupabaseConfig,
} from './db/supabase';
import { syncWithSupabase } from './db/sync';
import type {
  BudgetSettings,
  Category,
  PaymentMode,
  TabKey,
  Transaction,
  TransactionType,
} from './types';
import {
  buildMonthCalendar,
  computeCategoryBreakdown,
  computeWalletOverview,
  daysBetween,
  formatCompactINR,
  formatDisplayDate,
  formatINR,
  formatMonthTitle,
  shiftISODate,
  todayISO,
  toISODate,
} from './utils/ledger';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [transactions, setTransactions] = useState<Transaction[]>(() => loadTransactions(false));
  const [categories, setCategories] = useState<Category[]>(() => loadCategories());
  const [settings, setSettings] = useState<BudgetSettings>(() => loadBudgetSettings());
  const [pendingSyncCount, setPendingSyncCount] = useState(() => getPendingSyncCount());

  const [modalVisible, setModalVisible] = useState(false);
  const [modalType, setModalType] = useState<TransactionType>('expense');
  const [modalDate, setModalDate] = useState<string | undefined>(undefined);

  // Calendar state
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayISO());

  // Analytics filter
  const [range, setRange] = useState<'month' | 'cycle' | 'week' | 'all'>('month');

  // Settings & Supabase state
  const [lowBalanceText, setLowBalanceText] = useState(String(settings.lowBalanceThreshold));
  const [dailyLimitText, setDailyLimitText] = useState(String(settings.dailySpendLimit));
  const [newCategoryName, setNewCategoryName] = useState('');
  const [supaUrl, setSupaUrl] = useState(() => getSupabaseConfig().url);
  const [supaKey, setSupaKey] = useState(() => getSupabaseConfig().anonKey);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const refreshData = useCallback(() => {
    setTransactions(loadTransactions(false));
    setCategories(loadCategories());
    const nextSettings = loadBudgetSettings();
    setSettings(nextSettings);
    setLowBalanceText(String(nextSettings.lowBalanceThreshold));
    setDailyLimitText(String(nextSettings.dailySpendLimit));
    setPendingSyncCount(getPendingSyncCount());
  }, []);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    client.auth.getUser().then(({ data }) => {
      setSignedInEmail(data.user?.email ?? null);
    });
  }, []);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const overview = useMemo(
    () => computeWalletOverview(transactions, settings),
    [transactions, settings]
  );

  const calendar = useMemo(
    () => buildMonthCalendar(transactions, calYear, calMonth),
    [transactions, calYear, calMonth]
  );

  const selectedDay =
    calendar.cells.find((c) => c.date === selectedDate && c.inCurrentMonth) ??
    calendar.cells.find((c) => c.inCurrentMonth) ??
    calendar.cells[0];

  const deposits = useMemo(
    () =>
      transactions
        .filter((t) => !t.isDeleted && t.type === 'deposit')
        .sort((a, b) => b.txDate.localeCompare(a.txDate)),
    [transactions]
  );

  const analyticsBreakdown = useMemo(() => {
    const today = todayISO();
    let from: string | undefined;
    let to: string | undefined;
    if (range === 'week') {
      from = shiftISODate(today, -6);
      to = today;
    } else if (range === 'month') {
      const d = new Date();
      from = toISODate(new Date(d.getFullYear(), d.getMonth(), 1));
      to = today;
    } else if (range === 'cycle') {
      from = deposits[0]?.txDate;
      to = today;
    }
    return computeCategoryBreakdown(transactions, categories, from, to);
  }, [transactions, categories, range, deposits]);

  const openModal = (type: TransactionType, date?: string) => {
    setModalType(type);
    setModalDate(date);
    setModalVisible(true);
  };

  const handleCreateTransaction = (data: {
    type: TransactionType;
    amount: number;
    categoryId: string | null;
    note: string;
    paymentMode: PaymentMode;
    txDate: string;
  }) => {
    addTransaction(data);
    refreshData();
  };

  const handleDelete = (id: string) => {
    if (!window.confirm('Delete this entry?')) return;
    softDeleteTransaction(id);
    refreshData();
  };

  const goMonth = (delta: number) => {
    const next = new Date(calYear, calMonth + delta, 1);
    setCalYear(next.getFullYear());
    setCalMonth(next.getMonth());
    setSelectedDate(toISODate(next));
  };

  const handleSaveAlerts = () => {
    updateBudgetSettings(Number(lowBalanceText) || 0, Number(dailyLimitText) || 0);
    refreshData();
    setStatusMessage('Alert thresholds saved.');
  };

  const handleAddCategory = () => {
    if (!newCategoryName.trim()) return;
    addCustomCategory(newCategoryName);
    setNewCategoryName('');
    refreshData();
    setStatusMessage('Custom category added.');
  };

  const handleSaveSupaConfig = async () => {
    saveSupabaseConfig(supaUrl, supaKey);
    const client = getSupabaseClient();
    if (!client) {
      setStatusMessage('Enter a valid https:// Supabase URL and Anon Key.');
      return;
    }
    const { data } = await client.auth.getUser();
    setSignedInEmail(data.user?.email ?? null);
    setStatusMessage('Supabase config saved.');
  };

  const handleAuth = async (mode: 'signin' | 'signup') => {
    const client = getSupabaseClient();
    if (!client) {
      setStatusMessage('Save your Supabase URL and Anon Key first.');
      return;
    }
    const res =
      mode === 'signup'
        ? await client.auth.signUp({ email: email.trim(), password })
        : await client.auth.signInWithPassword({ email: email.trim(), password });

    if (res.error) {
      setStatusMessage(res.error.message);
      return;
    }
    setSignedInEmail(res.data.user?.email ?? email.trim());
    setStatusMessage(
      mode === 'signup'
        ? 'Account created! Tap Sync Now to sync your data.'
        : 'Signed in! Tap Sync Now to pull & push data.'
    );
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      const res = await syncWithSupabase();
      refreshData();
      setStatusMessage(res.message);
    } finally {
      setSyncing(false);
    }
  };

  const handleSignOut = async () => {
    const client = getSupabaseClient();
    if (client) await client.auth.signOut();
    setSignedInEmail(null);
    setStatusMessage('Signed out.');
  };

  const dailyProgress =
    settings.dailySpendLimit > 0
      ? Math.min(100, Math.round((overview.todaySpent / settings.dailySpendLimit) * 100))
      : 0;

  const maxWeekSpend = Math.max(1, ...calendar.weeks.map((w) => w.spent));

  const renderTxRow = (tx: Transaction, showDate = true) => {
    const isDeposit = tx.type === 'deposit';
    const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;
    const color = isDeposit ? '#16a34a' : cat?.color ?? '#4f46e5';
    const title = isDeposit
      ? tx.note || 'Dad Sent Money'
      : tx.note || cat?.shortName || 'Expense';
    const meta = [
      isDeposit ? 'Allowance Deposit' : cat?.shortName ?? 'Misc',
      tx.paymentMode,
      ...(showDate ? [formatDisplayDate(tx.txDate)] : []),
    ].join(' · ');

    return (
      <div key={tx.id} className="tx-row">
        <div className="tx-icon" style={{ backgroundColor: `${color}18` }}>
          {isDeposit ? (
            <ArrowDownCircle size={20} color={color} />
          ) : (
            <CategoryIcon icon={cat?.icon ?? 'pricetag-outline'} size={20} color={color} />
          )}
        </div>
        <div className="tx-body">
          <div className="tx-title">{title}</div>
          <div className="tx-sub">{meta}</div>
        </div>
        <div className="tx-right">
          <span className={`tx-amt ${isDeposit ? 'deposit' : 'expense'}`}>
            {isDeposit ? '+' : '-'}
            {formatINR(tx.amount)}
          </span>
          <button
            type="button"
            className="icon-btn"
            aria-label="Delete"
            onClick={() => handleDelete(tx.id)}
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1>Hostel Wallet</h1>
          <div className="sub">{formatDisplayDate(todayISO())}</div>
        </div>
        <button className="sync-pill" onClick={() => setActiveTab('settings')}>
          {pendingSyncCount > 0 ? (
            <CloudUpload size={15} color="#d97706" />
          ) : (
            <Cloud size={15} color="#16a34a" />
          )}
          <span>{pendingSyncCount > 0 ? `${pendingSyncCount} pending` : 'Synced / Local'}</span>
        </button>
      </header>

      <main className="page">
        {activeTab === 'home' && (
          <>
            <section className="hero-card">
              <div className="hero-label">Current Wallet Balance</div>
              <div className={`hero-balance ${overview.currentBalance < 0 ? 'negative' : ''}`}>
                {formatINR(overview.currentBalance)}
              </div>

              <div className="deposit-pill">
                <Wallet size={16} color="#c7d2fe" />
                <span>
                  {overview.lastDeposit
                    ? `Dad last sent ${formatINR(overview.lastDeposit.amount)} on ${formatDisplayDate(
                        overview.lastDeposit.txDate
                      )} (${
                        overview.daysSinceLastDeposit === 0
                          ? 'today'
                          : `${overview.daysSinceLastDeposit}d ago`
                      })`
                    : 'Tap "Dad Sent Money" to record your first allowance transfer.'}
                </span>
              </div>

              <div className="hero-stats">
                <div>
                  <span>Total Received</span>
                  <strong>{formatINR(overview.totalDeposited)}</strong>
                </div>
                <div>
                  <span>Total Spent</span>
                  <strong>{formatINR(overview.totalSpent)}</strong>
                </div>
              </div>
            </section>

            {overview.isLowBalance && (
              <div className="alert-danger">
                <AlertCircle size={20} color="#e11d48" />
                <div>
                  <strong>Low Balance Alert</strong>
                  Wallet ({formatINR(overview.currentBalance)}) is at or below{' '}
                  {formatINR(settings.lowBalanceThreshold)}.
                </div>
              </div>
            )}

            <section className="card">
              <div className="limit-top">
                <span>Today&apos;s Spend</span>
                <strong className={overview.isOverDailyLimit ? 'over' : ''}>
                  {formatINR(overview.todaySpent)} / {formatINR(settings.dailySpendLimit)}
                </strong>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{
                    width: `${dailyProgress}%`,
                    backgroundColor: overview.isOverDailyLimit
                      ? '#e11d48'
                      : dailyProgress > 80
                        ? '#d97706'
                        : '#4f46e5',
                  }}
                />
              </div>
              {overview.isOverDailyLimit && (
                <div className="limit-warn">
                  Daily limit exceeded by{' '}
                  {formatINR(overview.todaySpent - settings.dailySpendLimit)}!
                </div>
              )}
            </section>

            <div className="actions-row">
              <button
                className="primary-action expense"
                onClick={() => openModal('expense')}
              >
                <MinusCircle size={19} />
                <span>Add Expense</span>
              </button>
              <button
                className="primary-action deposit"
                onClick={() => openModal('deposit')}
              >
                <PlusCircle size={19} />
                <span>Dad Sent Money</span>
              </button>
            </div>

            {overview.lastDeposit && (
              <div className="cycle-strip" onClick={() => setActiveTab('calendar')}>
                <div>
                  <strong>Since Last Deposit</strong>
                  <span>
                    Spent {formatINR(overview.spentSinceLastDeposit)} out of{' '}
                    {formatINR(overview.lastDeposit.amount)}
                  </span>
                </div>
                <span className="link">Calendar →</span>
              </div>
            )}

            <div className="section-header">
              <h3>Recent Activity</h3>
              <button className="text-link" onClick={() => setActiveTab('calendar')}>
                View Calendar
              </button>
            </div>

            {transactions.length === 0 ? (
              <div className="card empty-box">
                No entries yet. Add a deposit or expense, or load sample data in Sync &amp; Alerts.
              </div>
            ) : (
              transactions.slice(0, 8).map((tx) => renderTxRow(tx))
            )}
          </>
        )}

        {activeTab === 'calendar' && (
          <>
            <div className="month-nav">
              <button className="nav-square" onClick={() => goMonth(-1)}>
                <ChevronLeft size={20} />
              </button>
              <h2>{formatMonthTitle(calYear, calMonth)}</h2>
              <button className="nav-square" onClick={() => goMonth(1)}>
                <ChevronRight size={20} />
              </button>
            </div>

            <div className="month-stats">
              <div className="stat-tile">
                <span>Dad Sent</span>
                <strong style={{ color: '#16a34a' }}>
                  +{formatINR(calendar.monthDeposited)}
                </strong>
              </div>
              <div className="stat-tile">
                <span>Spent</span>
                <strong style={{ color: '#e11d48' }}>
                  -{formatINR(calendar.monthSpent)}
                </strong>
              </div>
              <div className="stat-tile">
                <span>Month End Wallet</span>
                <strong>{formatINR(calendar.monthClosingWallet)}</strong>
              </div>
            </div>

            <div className="legend-row">
              <span className="legend-item">
                <i className="dot" style={{ background: '#16a34a' }} /> Dad Sent (+)
              </span>
              <span className="legend-item">
                <i className="dot" style={{ background: '#e11d48' }} /> Day Spend (-)
              </span>
              <span className="legend-item">
                <i className="dot" style={{ background: '#64748b' }} /> Day Wallet
              </span>
            </div>

            <div className="card">
              <div className="weekday-grid">
                {WEEKDAYS.map((wd) => (
                  <div key={wd} className="weekday-cell">
                    {wd}
                  </div>
                ))}
              </div>
              <div className="cal-grid">
                {calendar.cells.map((cell) => {
                  const isSelected = selectedDay?.date === cell.date;
                  const isToday = cell.date === todayISO();
                  const hasDeposit = cell.inCurrentMonth && cell.deposited > 0;
                  const hasSpend = cell.inCurrentMonth && cell.spent > 0;

                  return (
                    <button
                      key={cell.date}
                      type="button"
                      disabled={!cell.inCurrentMonth}
                      onClick={() => setSelectedDate(cell.date)}
                      className={`day-cell ${!cell.inCurrentMonth ? 'muted' : ''} ${
                        hasDeposit ? 'has-deposit' : ''
                      } ${isSelected ? 'selected' : ''}`}
                    >
                      <div className={`day-num ${isToday ? 'today' : ''}`}>
                        <span>{cell.dayOfMonth}</span>
                        {hasDeposit && (
                          <i className="dot" style={{ width: 6, height: 6, background: '#16a34a' }} />
                        )}
                      </div>
                      {cell.inCurrentMonth && (
                        <div className="day-metrics">
                          {hasDeposit && (
                            <div className="day-dep">+{formatCompactINR(cell.deposited)}</div>
                          )}
                          {hasSpend && (
                            <div className="day-exp">-{formatCompactINR(cell.spent)}</div>
                          )}
                          <div className="day-bal">{formatCompactINR(cell.closingWallet)}</div>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedDay && (
              <div className="card">
                <div className="day-inspector-top">
                  <div>
                    <strong>{formatDisplayDate(selectedDay.date)}</strong>
                    <div className="tx-sub">{selectedDay.date}</div>
                  </div>
                  <div className="mini-actions">
                    <button
                      className="mini-btn exp"
                      onClick={() => openModal('expense', selectedDay.date)}
                    >
                      + Expense
                    </button>
                    <button
                      className="mini-btn dep"
                      onClick={() => openModal('deposit', selectedDay.date)}
                    >
                      + Dad Sent
                    </button>
                  </div>
                </div>

                <div className="wallet-strip">
                  <div>
                    <span>Opening</span>
                    <strong>{formatINR(selectedDay.openingWallet)}</strong>
                  </div>
                  <div>
                    <span>Dad Sent</span>
                    <strong style={{ color: '#16a34a' }}>
                      +{formatINR(selectedDay.deposited)}
                    </strong>
                  </div>
                  <div>
                    <span>Spent</span>
                    <strong style={{ color: '#e11d48' }}>
                      -{formatINR(selectedDay.spent)}
                    </strong>
                  </div>
                  <div>
                    <span>Day Wallet</span>
                    <strong>{formatINR(selectedDay.closingWallet)}</strong>
                  </div>
                </div>

                {selectedDay.transactions.length === 0 ? (
                  <div className="empty-box">No transactions recorded on this day.</div>
                ) : (
                  selectedDay.transactions.map((tx) => renderTxRow(tx, false))
                )}
              </div>
            )}

            <div className="section-header">
              <h3>Weekly Spending Summary</h3>
            </div>
            {calendar.weeks.map((week) => (
              <div key={week.weekNumber} className="card">
                <div className="week-card-top">
                  <span>{week.label}</span>
                  <span style={{ color: '#64748b', fontSize: 12 }}>
                    End Wallet: {formatINR(week.endWallet)}
                  </span>
                </div>
                <div className="week-card-nums">
                  <span style={{ color: '#e11d48' }}>Spent {formatINR(week.spent)}</span>
                  {week.deposited > 0 && (
                    <span style={{ color: '#16a34a' }}>
                      Dad Sent +{formatINR(week.deposited)}
                    </span>
                  )}
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${Math.round((week.spent / maxWeekSpend) * 100)}%`,
                      backgroundColor: '#e11d48',
                    }}
                  />
                </div>
              </div>
            ))}
          </>
        )}

        {activeTab === 'analytics' && (
          <>
            <div className="section-header">
              <h3>Category Breakdown</h3>
            </div>

            <div className="filter-pills">
              {(
                [
                  { key: 'month', label: 'This Month' },
                  { key: 'cycle', label: 'Last Deposit' },
                  { key: 'week', label: 'Last 7 Days' },
                  { key: 'all', label: 'All Time' },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  className={`pill-btn ${range === item.key ? 'active' : ''}`}
                  onClick={() => setRange(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <section className="hero-card">
              <div className="hero-label">Total Spent in Period</div>
              <div className="hero-balance">{formatINR(analyticsBreakdown.totalSpent)}</div>
            </section>

            <div className="card">
              {analyticsBreakdown.items.map((item) => (
                <div key={item.category.id} className="cat-bar-row">
                  <div className="cat-bar-top">
                    <div className="cat-bar-left">
                      <div
                        className="cat-bar-icon"
                        style={{ backgroundColor: `${item.category.color}18` }}
                      >
                        <CategoryIcon
                          icon={item.category.icon}
                          size={16}
                          color={item.category.color}
                        />
                      </div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700 }}>{item.category.name}</div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>
                          {item.count} {item.count === 1 ? 'entry' : 'entries'} ·{' '}
                          {item.percentage}%
                        </div>
                      </div>
                    </div>
                    <strong style={{ fontSize: 14 }}>{formatINR(item.total)}</strong>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${item.percentage}%`,
                        backgroundColor: item.category.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="section-header">
              <h3>Dad&apos;s Deposit History</h3>
            </div>
            {deposits.length >= 2 && (
              <div
                className="card"
                style={{ background: '#dcfce7', color: '#166534', fontWeight: 600, fontSize: 13 }}
              >
                Avg transfer:{' '}
                {formatINR(
                  Math.round(
                    deposits.reduce((s, d) => s + d.amount, 0) / deposits.length
                  )
                )}{' '}
                every ~
                {Math.round(
                  deposits
                    .slice(0, -1)
                    .reduce(
                      (s, d, i) => s + Math.abs(daysBetween(deposits[i + 1].txDate, d.txDate)),
                      0
                    ) /
                    (deposits.length - 1)
                )}{' '}
                days
              </div>
            )}
            {deposits.length === 0 ? (
              <div className="card empty-box">No deposits logged yet.</div>
            ) : (
              deposits.map((d, i) => {
                const prev = deposits[i + 1];
                const gap = prev ? Math.abs(daysBetween(prev.txDate, d.txDate)) : null;
                return (
                  <div key={d.id} className="tx-row">
                    <div className="tx-icon" style={{ backgroundColor: '#dcfce7' }}>
                      <Wallet size={18} color="#16a34a" />
                    </div>
                    <div className="tx-body">
                      <div className="tx-title">{d.note || 'Dad Sent Money'}</div>
                      <div className="tx-sub">
                        {formatDisplayDate(d.txDate)} ({d.txDate}) · {d.paymentMode}
                        {gap !== null ? ` · +${gap}d after prev` : ''}
                      </div>
                    </div>
                    <span className="tx-amt deposit">+{formatINR(d.amount)}</span>
                  </div>
                );
              })
            )}
          </>
        )}

        {activeTab === 'settings' && (
          <>
            {statusMessage && (
              <div
                className="card"
                style={{ background: '#eef2ff', color: '#3730a3', fontWeight: 600, fontSize: 13 }}
              >
                {statusMessage}
              </div>
            )}

            <div className="card">
              <h3 style={{ margin: '0 0 8px' }}>Spend &amp; Balance Alerts (₹)</h3>
              <label className="field-label">Low Wallet Balance Alert (₹)</label>
              <input
                type="number"
                className="text-input"
                value={lowBalanceText}
                onChange={(e) => setLowBalanceText(e.target.value)}
              />
              <label className="field-label">Daily Spend Limit Warning (₹)</label>
              <input
                type="number"
                className="text-input"
                value={dailyLimitText}
                onChange={(e) => setDailyLimitText(e.target.value)}
              />
              <button className="btn-primary" onClick={handleSaveAlerts}>
                Save Alert Limits
              </button>
            </div>

            <div className="card">
              <h3 style={{ margin: '0 0 8px' }}>Expense Categories ({categories.length})</h3>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  className="text-input"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Add category (e.g. Laundry, Gym)"
                />
                <button
                  className="btn-primary"
                  style={{ width: 'auto', marginTop: 0, padding: '0 16px' }}
                  onClick={handleAddCategory}
                >
                  Add
                </button>
              </div>
              <div className="cat-grid" style={{ marginTop: 10 }}>
                {categories.map((c) => (
                  <span key={c.id} className="cat-chip">
                    <i className="dot" style={{ background: c.color }} />
                    {c.shortName}
                  </span>
                ))}
              </div>
            </div>

            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0 }}>Supabase Cloud Sync</h3>
                <span
                  style={{
                    background: '#fef3c7',
                    color: '#92400e',
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '3px 8px',
                    borderRadius: 10,
                  }}
                >
                  {pendingSyncCount} pending
                </span>
              </div>
              <p className="tx-sub" style={{ lineHeight: 1.5, marginTop: 6 }}>
                Connect the exact same Supabase project as your Android APK so both your phone
                app and this website stay synced.
              </p>

              <label className="field-label">Supabase Project URL</label>
              <input
                type="url"
                className="text-input"
                value={supaUrl}
                onChange={(e) => setSupaUrl(e.target.value)}
                placeholder="https://xyz.supabase.co"
              />
              <label className="field-label">Supabase Anon Key</label>
              <input
                type="text"
                className="text-input"
                value={supaKey}
                onChange={(e) => setSupaKey(e.target.value)}
                placeholder="eyJhbGciOi..."
              />
              <button className="btn-secondary" onClick={handleSaveSupaConfig}>
                Save Supabase Config
              </button>

              {signedInEmail ? (
                <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid #e2e8f0' }}>
                  <div style={{ color: '#16a34a', fontWeight: 700, fontSize: 13 }}>
                    Signed in as {signedInEmail}
                  </div>
                  <div className="btn-row">
                    <button
                      className="btn-primary"
                      disabled={syncing}
                      onClick={handleSyncNow}
                    >
                      {syncing ? 'Syncing...' : 'Sync Now'}
                    </button>
                    <button className="btn-secondary" onClick={handleSignOut}>
                      Sign Out
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid #e2e8f0' }}>
                  <label className="field-label">Account Email</label>
                  <input
                    type="email"
                    className="text-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@example.com"
                  />
                  <label className="field-label">Password</label>
                  <input
                    type="password"
                    className="text-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                  <div className="btn-row">
                    <button className="btn-primary" onClick={() => handleAuth('signin')}>
                      Sign In
                    </button>
                    <button className="btn-secondary" onClick={() => handleAuth('signup')}>
                      Create Account
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="card">
              <h3 style={{ margin: '0 0 8px' }}>Data Tools</h3>
              <button
                className="btn-secondary"
                onClick={() => {
                  seedSampleHostelData();
                  refreshData();
                  setStatusMessage('Loaded sample hostel month.');
                }}
              >
                Load Sample Hostel Month
              </button>
              <button
                className="btn-danger"
                onClick={() => {
                  if (!window.confirm('Clear all transactions?')) return;
                  clearAllTransactions();
                  refreshData();
                  setStatusMessage('All transactions cleared.');
                }}
              >
                Clear All Transactions
              </button>
            </div>
          </>
        )}
      </main>

      <nav className="bottom-tabs">
        {(
          [
            { key: 'home', label: 'Home', Icon: Home },
            { key: 'calendar', label: 'Calendar', Icon: Calendar },
            { key: 'analytics', label: 'Categories', Icon: PieChart },
            { key: 'settings', label: 'Sync & Alerts', Icon: Settings },
          ] as const
        ).map(({ key, label, Icon }) => (
          <button
            key={key}
            className={`tab-btn ${activeTab === key ? 'active' : ''}`}
            onClick={() => setActiveTab(key)}
          >
            <Icon size={20} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <TransactionModal
        visible={modalVisible}
        initialType={modalType}
        initialDate={modalDate}
        categories={categories}
        currentBalance={overview.currentBalance}
        todaySpent={overview.todaySpent}
        settings={settings}
        onClose={() => setModalVisible(false)}
        onSubmit={handleCreateTransaction}
      />
    </div>
  );
}
