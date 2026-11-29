-- Hostel Wallet - Supabase PostgreSQL Schema (Shared by both Android APK & Web App)
-- Run this in your Supabase project's SQL Editor (Dashboard -> SQL Editor -> New Query)

create table if not exists public.categories (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  short_name text not null,
  icon text not null default 'pricetag-outline',
  color text not null default '#475569',
  is_default boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (id, user_id)
);

create table if not exists public.transactions (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('deposit', 'expense')),
  amount numeric(12, 2) not null check (amount > 0),
  category_id text,
  note text not null default '',
  payment_mode text not null default 'UPI' check (payment_mode in ('UPI', 'Cash')),
  tx_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  primary key (id, user_id)
);

create index if not exists idx_transactions_user_date
  on public.transactions (user_id, tx_date desc);

create table if not exists public.budget_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  currency text not null default 'INR',
  low_balance_threshold numeric(12, 2) not null default 500,
  daily_spend_limit numeric(12, 2) not null default 300,
  updated_at timestamptz not null default now()
);

alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.budget_settings enable row level security;

create policy "Users manage own categories"
  on public.categories for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own transactions"
  on public.transactions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own budget_settings"
  on public.budget_settings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
