import { AlertTriangle, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BudgetSettings, Category, PaymentMode, TransactionType } from '../types';
import { formatDisplayDate, formatINR, shiftISODate, todayISO } from '../utils/ledger';
import { CategoryIcon } from './CategoryIcon';

interface TransactionModalProps {
  visible: boolean;
  initialType: TransactionType;
  initialDate?: string;
  categories: Category[];
  currentBalance: number;
  todaySpent: number;
  settings: BudgetSettings;
  onClose: () => void;
  onSubmit: (data: {
    type: TransactionType;
    amount: number;
    categoryId: string | null;
    note: string;
    paymentMode: PaymentMode;
    txDate: string;
  }) => void;
}

const EXPENSE_PRESETS = [20, 50, 100, 200, 500];
const DEPOSIT_PRESETS = [1000, 2000, 3000, 5000];

export function TransactionModal({
  visible,
  initialType,
  initialDate,
  categories,
  currentBalance,
  todaySpent,
  settings,
  onClose,
  onSubmit,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(initialType);
  const [amountText, setAmountText] = useState('');
  const [categoryId, setCategoryId] = useState('mess-food');
  const [note, setNote] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [txDate, setTxDate] = useState(initialDate || todayISO());

  useEffect(() => {
    if (visible) {
      setType(initialType);
      setAmountText('');
      setNote('');
      setPaymentMode('UPI');
      setTxDate(initialDate || todayISO());
      if (categories.length > 0 && !categories.some((c) => c.id === categoryId)) {
        setCategoryId(categories[0].id);
      }
    }
  }, [visible, initialType, initialDate, categories]);

  if (!visible) return null;

  const parsedAmount = Number(amountText) || 0;
  const presets = type === 'deposit' ? DEPOSIT_PRESETS : EXPENSE_PRESETS;
  const projectedBalance =
    type === 'deposit' ? currentBalance + parsedAmount : currentBalance - parsedAmount;
  const isAddingForToday = txDate === todayISO();
  const projectedTodaySpend =
    type === 'expense' && isAddingForToday ? todaySpent + parsedAmount : todaySpent;

  const willTriggerLowBalance =
    type === 'expense' &&
    parsedAmount > 0 &&
    projectedBalance <= settings.lowBalanceThreshold;
  const willExceedDailyLimit =
    type === 'expense' &&
    parsedAmount > 0 &&
    isAddingForToday &&
    settings.dailySpendLimit > 0 &&
    projectedTodaySpend > settings.dailySpendLimit;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedAmount || parsedAmount <= 0) return;
    onSubmit({
      type,
      amount: parsedAmount,
      categoryId: type === 'deposit' ? null : categoryId,
      note: note.trim() || (type === 'deposit' ? 'Dad Sent Money' : ''),
      paymentMode,
      txDate,
    });
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form
        className="modal-sheet"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="modal-header">
          <h2>{type === 'deposit' ? 'Dad Sent Money' : 'Add Expense'}</h2>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="type-switch">
          <button
            type="button"
            className={`switch-btn ${type === 'expense' ? 'active-expense' : ''}`}
            onClick={() => setType('expense')}
          >
            Expense (-)
          </button>
          <button
            type="button"
            className={`switch-btn ${type === 'deposit' ? 'active-deposit' : ''}`}
            onClick={() => setType('deposit')}
          >
            Dad Sent (+)
          </button>
        </div>

        <label className="field-label">Amount (₹)</label>
        <div className="amount-box">
          <span className="rupee-prefix">₹</span>
          <input
            type="number"
            min="1"
            step="1"
            required
            autoFocus
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            placeholder="0"
          />
        </div>

        <div className="preset-row">
          {presets.map((val) => (
            <button
              key={val}
              type="button"
              className="preset-chip"
              onClick={() => setAmountText(String(val))}
            >
              +{formatINR(val)}
            </button>
          ))}
        </div>

        {(willExceedDailyLimit || willTriggerLowBalance) && (
          <div className="warn-banner">
            <AlertTriangle size={18} />
            <div>
              {willExceedDailyLimit && (
                <div>
                  Today&apos;s spend will reach {formatINR(projectedTodaySpend)} (limit{' '}
                  {formatINR(settings.dailySpendLimit)}).
                </div>
              )}
              {willTriggerLowBalance && (
                <div>
                  Wallet will drop to {formatINR(projectedBalance)} (below{' '}
                  {formatINR(settings.lowBalanceThreshold)} alert).
                </div>
              )}
            </div>
          </div>
        )}

        {type === 'expense' && (
          <>
            <label className="field-label">Category</label>
            <div className="cat-grid">
              {categories.map((cat) => {
                const selected = cat.id === categoryId;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`cat-chip ${selected ? 'selected' : ''}`}
                    style={
                      selected
                        ? { borderColor: cat.color, backgroundColor: `${cat.color}18`, color: cat.color }
                        : undefined
                    }
                    onClick={() => setCategoryId(cat.id)}
                  >
                    <CategoryIcon
                      icon={cat.icon}
                      size={15}
                      color={selected ? cat.color : '#64748b'}
                    />
                    <span>{cat.shortName}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        <label className="field-label">Date ({formatDisplayDate(txDate)})</label>
        <div className="date-row">
          <button
            type="button"
            className="step-btn"
            onClick={() => setTxDate((d) => shiftISODate(d, -1))}
          >
            <ChevronLeft size={18} />
          </button>
          <input
            type="date"
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            required
          />
          <button
            type="button"
            className="step-btn"
            onClick={() => setTxDate((d) => shiftISODate(d, 1))}
          >
            <ChevronRight size={18} />
          </button>
          <button
            type="button"
            className="today-btn"
            onClick={() => setTxDate(todayISO())}
          >
            Today
          </button>
        </div>

        <label className="field-label">Payment Mode</label>
        <div className="mode-row">
          {(['UPI', 'Cash'] as PaymentMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              className={`mode-btn ${paymentMode === mode ? 'active' : ''}`}
              onClick={() => setPaymentMode(mode)}
            >
              {mode}
            </button>
          ))}
        </div>

        <label className="field-label">Note (Optional)</label>
        <input
          type="text"
          className="text-input"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={
            type === 'deposit'
              ? 'e.g. Monthly allowance from Dad'
              : 'e.g. Canteen dinner / Auto / Apples'
          }
        />

        <button
          type="submit"
          className={`submit-btn ${type === 'deposit' ? 'deposit' : 'expense'}`}
        >
          {type === 'deposit' ? 'Save Deposit (+)' : 'Save Expense (-)'}
        </button>
      </form>
    </div>
  );
}
