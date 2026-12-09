import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'

/**
 * PGlite harness for the card payment RPCs (0061 → 0067 → 0079).
 *
 * The repo is online-only, so the shipped SQL runs on a real Postgres compiled to
 * WASM. What loads verbatim: 0061, 0067 and 0079 in full, `begin` … `commit`
 * included. What is stubbed: `auth.uid()` (reads the claims the tests set) and
 * the tables those migrations touch, in the state they had right before 0061 —
 * reduced to the columns the payment path reads or writes.
 *
 * RPCs run as `authenticated`: the payment functions are SECURITY DEFINER and
 * check ownership themselves, and the link table's guarantee is about what a
 * client CANNOT write. Asserting that as the superuser would prove nothing.
 */

const MIGRATIONS = resolve(__dirname, '../../../../../database/history/supabase-migrations')
// Normalized to LF so a Windows checkout with autocrlf reads the same SQL.
const read = (file: string) =>
  readFileSync(resolve(MIGRATIONS, file), 'utf-8').replace(/\r\n/g, '\n')

export const MIGRATION_0061 = read('0061_card_payment_legs.sql')
export const MIGRATION_0067 = read('0067_card_period_pending_anon_boundary.sql')
export const MIGRATION_0079 = read('0079_card_statement_taxes.sql')

export const USER = '00000000-0000-0000-0000-0000000000a1'

const SCHEMA = `
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$
    select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
  $$;
  create role authenticated;
  create role anon;
  grant usage on schema public to authenticated;
  grant usage on schema auth to authenticated;

  -- The real enums, not text: Postgres has no enum = text operator, and a harness
  -- that used text would pass comparisons the real database rejects.
  create type transaction_type as enum (
    'income', 'expense', 'transfer', 'adjustment', 'exchange', 'reimbursement', 'settlement'
  );
  create type account_type as enum ('cash', 'bank', 'credit');

  create table public.currencies (code text primary key);
  insert into public.currencies values ('ARS'), ('USD');

  create table public.categories (
    id             uuid primary key default gen_random_uuid(),
    user_id        uuid,
    name           text not null,
    canonical_name text not null
  );
  create table public.subcategories (
    id             uuid primary key default gen_random_uuid(),
    category_id    uuid not null references public.categories(id),
    user_id        uuid,
    name           text not null,
    canonical_name text not null,
    unique (category_id, canonical_name)
  );

  create table public.accounts (
    id                 uuid primary key default gen_random_uuid(),
    user_id            uuid not null references auth.users(id),
    name               text not null,
    type               account_type not null,
    is_active          boolean not null default true,
    credit_limit       numeric,
    network_id         uuid,
    other_network_name text,
    stamp_tax_rate     numeric
  );
  create table public.account_currencies (
    account_id    uuid not null references public.accounts(id),
    currency_code text not null references public.currencies(code),
    is_active     boolean not null default true,
    primary key (account_id, currency_code)
  );

  create table public.card_periods (
    id         uuid primary key default gen_random_uuid(),
    account_id uuid not null references public.accounts(id),
    start_date date not null,
    end_date   date not null,
    due_date   date not null
  );

  create table public.transactions (
    id                   uuid primary key default gen_random_uuid(),
    user_id              uuid not null,
    account_id           uuid references public.accounts(id),
    type                 transaction_type not null,
    amount               numeric(18,2) not null,
    currency_code        text not null,
    date                 date not null,
    category_id          uuid,
    subcategory_id       uuid,
    description          text,
    is_parent            boolean not null default false,
    status               text,
    card_period_id       uuid references public.card_periods(id),
    due_date             date,
    fx_rate_to_ars       numeric(18,6),
    reimbursement_target text,
    received_at          timestamptz,
    cancelled_at         timestamptz,
    created_at           timestamptz not null default now()
  );

  -- period_payments as 0050 left it: one row per period, with the stamp link.
  create table public.period_payments (
    id                       uuid primary key default gen_random_uuid(),
    period_id                uuid not null unique references public.card_periods(id),
    transaction_id           uuid not null references public.transactions(id),
    stamp_tax_transaction_id uuid references public.transactions(id) on delete set null,
    stamp_tax_link_known     boolean not null default true,
    created_at               timestamptz not null default now()
  );
  alter table public.period_payments enable row level security;

  grant select on all tables in schema public to authenticated;

  insert into public.categories (name, canonical_name) values ('Impuestos', 'impuestos');
  insert into public.subcategories (category_id, name, canonical_name)
    select id, 'Impuesto de sellos', 'impuesto-de-sellos' from public.categories;
`

export async function createPaymentDb(): Promise<PGlite> {
  const db = new PGlite()
  await db.exec(SCHEMA)
  await db.exec(MIGRATION_0061)
  await db.exec(MIGRATION_0067)
  await db.exec(MIGRATION_0079)
  await db.query(`insert into auth.users (id) values ($1)`, [USER])
  return db
}

/** Runs `fn` as the `authenticated` role with `USER`'s claims, then resets. */
export async function asUser<T>(db: PGlite, fn: () => Promise<T>): Promise<T> {
  await db.exec(
    `set role authenticated; select set_config('request.jwt.claims', '{"sub":"${USER}"}', false);`,
  )
  try {
    return await fn()
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claims', '', false);`)
  }
}

export type StatementFixture = {
  cardId: string
  periodId: string
  arsAccountId: string
  usdAccountId: string
}

/**
 * The real case: BBVA statement closing 2026-11-19, due 2026-12-03, owing
 * $27.856,20 and US$ 7,01, with a pesos account and a dollars account to pay from.
 */
export async function seedBbvaStatement(db: PGlite): Promise<StatementFixture> {
  const one = async (sql: string, params: unknown[] = []) =>
    ((await db.query<{ id: string }>(sql, params)).rows[0] as { id: string }).id

  const cardId = await one(
    `insert into public.accounts (user_id, name, type, other_network_name)
     values ($1, 'Mastercard BBVA', 'credit', 'Mastercard') returning id`,
    [USER],
  )
  const arsAccountId = await one(
    `insert into public.accounts (user_id, name, type) values ($1, 'CA/CC', 'bank') returning id`,
    [USER],
  )
  const usdAccountId = await one(
    `insert into public.accounts (user_id, name, type) values ($1, 'CA USD', 'bank') returning id`,
    [USER],
  )
  await db.query(
    `insert into public.account_currencies (account_id, currency_code)
     values ($1, 'ARS'), ($1, 'USD'), ($2, 'ARS'), ($2, 'USD')`,
    [arsAccountId, usdAccountId],
  )
  const periodId = await one(
    `insert into public.card_periods (account_id, start_date, end_date, due_date)
     values ($1, '2026-10-20', '2026-11-19', '2026-12-03') returning id`,
    [cardId],
  )
  await db.query(
    `insert into public.transactions
       (user_id, account_id, type, amount, currency_code, date, status, card_period_id, fx_rate_to_ars)
     values
       ($1, $2, 'expense', 27856.20, 'ARS', '2026-11-01', 'pending', $3, null),
       ($1, $2, 'expense', 7.01,     'USD', '2026-11-05', 'pending', $3, 1559.50)`,
    [USER, cardId, periodId],
  )
  return { cardId, periodId, arsAccountId, usdAccountId }
}

export const BBVA_CHARGES = [
  { kind: 'stamp_ars', amount: 33.76 },
  { kind: 'stamp_usd', amount: 15.6 },
  { kind: 'perception_income_tax', amount: 3279.62 },
  { kind: 'vat_digital_services', amount: 2295.73 },
  { kind: 'perception_gross_income', amount: 327.96 },
]
