import type { Category, Transaction } from '../types';
import {
  loadBudgetSettings,
  loadCategories,
  loadTransactions,
  saveCategories,
  saveTransactions,
} from './storage';
import { getSupabaseClient } from './supabase';

export interface SyncResult {
  ok: boolean;
  message: string;
  pushed: number;
  pulled: number;
}

export async function syncWithSupabase(): Promise<SyncResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      message: 'Supabase URL & Anon Key not configured yet.',
      pushed: 0,
      pulled: 0,
    };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      message: 'Please sign in to your Supabase account first.',
      pushed: 0,
      pulled: 0,
    };
  }

  let pushed = 0;
  let pulled = 0;

  // 1. Push pending categories
  const localCategories = loadCategories();
  const pendingCategories = localCategories.filter((c) => c.syncStatus === 'pending');
  if (pendingCategories.length > 0) {
    const payload = pendingCategories.map((c) => ({
      id: c.id,
      user_id: user.id,
      name: c.name,
      short_name: c.shortName,
      icon: c.icon,
      color: c.color,
      is_default: c.isDefault,
      updated_at: c.updatedAt,
    }));

    const { error } = await supabase
      .from('categories')
      .upsert(payload, { onConflict: 'id,user_id' });
    if (error) {
      return { ok: false, message: `Category sync failed: ${error.message}`, pushed, pulled };
    }
    pushed += pendingCategories.length;
  }

  // 2. Push pending transactions
  const localTransactions = loadTransactions(true);
  const pendingTx = localTransactions.filter((t) => t.syncStatus === 'pending');
  if (pendingTx.length > 0) {
    const payload = pendingTx.map((t) => ({
      id: t.id,
      user_id: user.id,
      type: t.type,
      amount: t.amount,
      category_id: t.categoryId,
      note: t.note,
      payment_mode: t.paymentMode,
      tx_date: t.txDate,
      created_at: t.createdAt,
      updated_at: t.updatedAt,
      is_deleted: t.isDeleted,
    }));

    const { error } = await supabase
      .from('transactions')
      .upsert(payload, { onConflict: 'id,user_id' });
    if (error) {
      return { ok: false, message: `Transaction sync failed: ${error.message}`, pushed, pulled };
    }
    pushed += pendingTx.length;
  }

  // 3. Push settings
  const settings = loadBudgetSettings();
  const { error: settingsError } = await supabase.from('budget_settings').upsert(
    {
      user_id: user.id,
      currency: settings.currency,
      low_balance_threshold: settings.lowBalanceThreshold,
      daily_spend_limit: settings.dailySpendLimit,
      updated_at: settings.updatedAt,
    },
    { onConflict: 'user_id' }
  );
  if (settingsError) {
    return { ok: false, message: `Settings sync failed: ${settingsError.message}`, pushed, pulled };
  }

  // 4. Pull & merge categories
  const { data: remoteCats, error: pullCatErr } = await supabase
    .from('categories')
    .select('*')
    .eq('user_id', user.id);
  if (pullCatErr) {
    return { ok: false, message: `Pull categories failed: ${pullCatErr.message}`, pushed, pulled };
  }

  const catMap = new Map<string, Category>(
    localCategories.map((c) => [c.id, { ...c, syncStatus: 'synced' as const }])
  );
  for (const rc of remoteCats ?? []) {
    const existing = catMap.get(rc.id);
    if (!existing || rc.updated_at > existing.updatedAt) {
      catMap.set(rc.id, {
        id: rc.id,
        name: rc.name,
        shortName: rc.short_name,
        icon: rc.icon,
        color: rc.color,
        isDefault: Boolean(rc.is_default),
        updatedAt: rc.updated_at,
        syncStatus: 'synced',
      });
    }
  }
  saveCategories(Array.from(catMap.values()));

  // 5. Pull & merge transactions
  const { data: remoteTx, error: pullTxErr } = await supabase
    .from('transactions')
    .select('*')
    .eq('user_id', user.id);
  if (pullTxErr) {
    return { ok: false, message: `Pull transactions failed: ${pullTxErr.message}`, pushed, pulled };
  }

  const txMap = new Map<string, Transaction>(
    localTransactions.map((t) => [t.id, { ...t, syncStatus: 'synced' as const }])
  );
  for (const rt of remoteTx ?? []) {
    const existing = txMap.get(rt.id);
    if (!existing || rt.updated_at > existing.updatedAt) {
      txMap.set(rt.id, {
        id: rt.id,
        type: rt.type === 'deposit' ? 'deposit' : 'expense',
        amount: Number(rt.amount),
        categoryId: rt.category_id,
        note: rt.note ?? '',
        paymentMode: rt.payment_mode === 'Cash' ? 'Cash' : 'UPI',
        txDate: rt.tx_date,
        createdAt: rt.created_at,
        updatedAt: rt.updated_at,
        syncStatus: 'synced',
        isDeleted: Boolean(rt.is_deleted),
      });
      pulled += 1;
    }
  }
  saveTransactions(Array.from(txMap.values()));

  return {
    ok: true,
    message: `Synced with Supabase! Pushed ${pushed} & pulled ${pulled} updates.`,
    pushed,
    pulled,
  };
}
