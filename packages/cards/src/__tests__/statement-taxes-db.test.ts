import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import {
  BBVA_CHARGES,
  MIGRATION_0079,
  USER,
  asUser,
  createPaymentDb,
  seedBbvaStatement,
  type StatementFixture,
} from './support/payment-db'

/**
 * Migration 0079 against a real Postgres: the five statement taxes, their links,
 * the USD-paid guard, the old signature kept as a wrapper, and the reversal.
 * Numbers are the BBVA statement that surfaced the defect.
 */

let db: PGlite

beforeAll(async () => {
  db = await createPaymentDb()
})

const TODAY = '2026-12-03'

function payInPesos(f: StatementFixture, arsAmount: number) {
  return [
    {
      payment_account_id: f.arsAccountId,
      payment_date: TODAY,
      allocations: [
        { settles_currency: 'ARS', settles_amount: arsAmount },
        { settles_currency: 'USD', settles_amount: 7.01, fx_rate_to_ars: 1649 },
      ],
    },
  ]
}

function payDollarsWithDollars(f: StatementFixture, arsAmount: number) {
  return [
    {
      payment_account_id: f.arsAccountId,
      payment_date: TODAY,
      allocations: [{ settles_currency: 'ARS', settles_amount: arsAmount }],
    },
    {
      payment_account_id: f.usdAccountId,
      payment_date: TODAY,
      allocations: [{ settles_currency: 'USD', settles_amount: 7.01 }],
    },
  ]
}

async function pay(periodId: string, payments: unknown, charges: unknown) {
  return asUser(db, async () => {
    const { rows } = await db.query<{ r: Record<string, unknown> }>(
      `select public.pay_card_period_legs($1, $2::jsonb, $3::date, $4::jsonb) as r`,
      [periodId, JSON.stringify(payments), TODAY, JSON.stringify(charges)],
    )
    return rows[0]!.r
  })
}

async function revert(periodId: string) {
  return asUser(db, async () => {
    const { rows } = await db.query<{ r: Record<string, unknown> }>(
      `select public.revert_card_period_payment($1) as r`,
      [periodId],
    )
    return rows[0]!.r
  })
}

async function pending(periodId: string) {
  const { rows } = await db.query<{ currency_code: string; pending: string }>(
    `select currency_code, pending::text from public.card_period_pending($1)`,
    [periodId],
  )
  return Object.fromEntries(rows.map((r) => [r.currency_code, r.pending]))
}

async function taxRows(periodId: string) {
  const { rows } = await db.query<{ amount: string; subcategory: string; kind: string | null }>(
    `select t.amount::text as amount, s.canonical_name as subcategory, c.kind
       from public.transactions t
       join public.subcategories s on s.id = t.subcategory_id
       left join public.period_payment_charges c on c.transaction_id = t.id
      where t.card_period_id = $1
      order by t.amount`,
    [periodId],
  )
  return rows
}

describe('0079 · paying a statement with dollar taxes', () => {
  it('registers the five taxes of the BBVA case in one pesos debit', async () => {
    const f = await seedBbvaStatement(db)
    const result = await pay(f.periodId, payInPesos(f, 33808.87), BBVA_CHARGES)

    expect(result.settled).toBe(true)
    expect(Number(result.stamp_tax_base_ars)).toBe(33759.51)

    const { rows: debits } = await db.query<{ amount: string; currency_code: string }>(
      `select amount::text, currency_code from public.transactions where id = any($1::uuid[])`,
      [result.transaction_ids],
    )
    expect(debits).toEqual([{ amount: '45368.36', currency_code: 'ARS' }])

    expect(await taxRows(f.periodId)).toEqual([
      { amount: '15.60', subcategory: 'impuesto-de-sellos', kind: 'stamp_usd' },
      { amount: '33.76', subcategory: 'impuesto-de-sellos', kind: 'stamp_ars' },
      { amount: '327.96', subcategory: 'percepcion-iibb', kind: 'perception_gross_income' },
      { amount: '2295.73', subcategory: 'iva-servicios-digitales', kind: 'vat_digital_services' },
      { amount: '3279.62', subcategory: 'percepcion-ganancias', kind: 'perception_income_tax' },
    ])
    expect(await pending(f.periodId)).toEqual({ ARS: '0.00', USD: '0.00' })

    // The new path no longer writes the legacy single-stamp link.
    const { rows: legs } = await db.query(
      `select 1 from public.period_payments
        where period_id = $1 and stamp_tax_transaction_id is not null`,
      [f.periodId],
    )
    expect(legs).toHaveLength(0)
  })

  it('pays dollars with dollars with only the pesos stamp, on the pesos-only base', async () => {
    const f = await seedBbvaStatement(db)
    const result = await pay(f.periodId, payDollarsWithDollars(f, 27884.06), [
      { kind: 'stamp_ars', amount: 27.86 },
    ])

    expect(result.settled).toBe(true)
    expect(Number(result.stamp_tax_base_ars)).toBe(27856.2)

    const { rows: debits } = await db.query<{ amount: string; currency_code: string }>(
      `select amount::text, currency_code from public.transactions
        where id = any($1::uuid[]) order by currency_code`,
      [result.transaction_ids],
    )
    expect(debits).toEqual([
      { amount: '27884.06', currency_code: 'ARS' },
      { amount: '7.01', currency_code: 'USD' },
    ])
    expect(await taxRows(f.periodId)).toEqual([
      { amount: '27.86', subcategory: 'impuesto-de-sellos', kind: 'stamp_ars' },
    ])
  })

  it('rejects a dollar tax on a payment that cancels dollars with dollars, writing nothing', async () => {
    const f = await seedBbvaStatement(db)
    await expect(
      pay(f.periodId, payDollarsWithDollars(f, 31135.82), [
        { kind: 'perception_income_tax', amount: 3279.62 },
      ]),
    ).rejects.toThrow(/usd_charges_with_usd_payment/)

    expect(await taxRows(f.periodId)).toEqual([])
    const { rows } = await db.query(`select 1 from public.period_payments where period_id = $1`, [
      f.periodId,
    ])
    expect(rows).toHaveLength(0)
  })

  it('rejects an unknown kind, a repeated kind and a non-positive amount', async () => {
    const f = await seedBbvaStatement(db)
    await expect(
      pay(f.periodId, payInPesos(f, 27856.2), [{ kind: 'interest', amount: 1 }]),
    ).rejects.toThrow(/invalid_charge/)
    await expect(
      pay(f.periodId, payInPesos(f, 27856.2), [
        { kind: 'stamp_ars', amount: 1 },
        { kind: 'stamp_ars', amount: 2 },
      ]),
    ).rejects.toThrow(/duplicate_charge/)
    await expect(
      pay(f.periodId, payInPesos(f, 27856.2), [{ kind: 'stamp_usd', amount: 0 }]),
    ).rejects.toThrow(/invalid_charge/)
  })

  it('keeps the old signature working as a wrapper that registers the pesos stamp', async () => {
    const f = await seedBbvaStatement(db)
    const result = await asUser(db, async () => {
      const { rows } = await db.query<{ r: Record<string, unknown> }>(
        `select public.pay_card_period_legs($1, $2::jsonb, $3::date, $4::numeric) as r`,
        [f.periodId, JSON.stringify(payInPesos(f, 27884.06)), TODAY, 27.86],
      )
      return rows[0]!.r
    })
    expect(result.settled).toBe(true)
    expect(await taxRows(f.periodId)).toEqual([
      { amount: '27.86', subcategory: 'impuesto-de-sellos', kind: 'stamp_ars' },
    ])
  })
})

describe('0079 · undoing a payment with dollar taxes', () => {
  it('deletes the five taxes and brings the debt back to the original statement', async () => {
    const f = await seedBbvaStatement(db)
    await pay(f.periodId, payInPesos(f, 33808.87), BBVA_CHARGES)

    const result = await revert(f.periodId)
    expect(result.charges_deleted).toBe(5)
    expect(result.stamp_tax).toBe('deleted')
    expect(result.movements_reverted).toBe(2)

    expect(await taxRows(f.periodId)).toEqual([])
    expect(await pending(f.periodId)).toEqual({ ARS: '27856.20', USD: '7.01' })
    const { rows } = await db.query(`select 1 from public.period_payment_charges where period_id = $1`, [
      f.periodId,
    ])
    expect(rows).toHaveLength(0)
  })

  it('still reverts a payment linked by the legacy stamp column', async () => {
    const f = await seedBbvaStatement(db)
    // A payment as the old path wrote it: stamp linked from the leg, no charge rows.
    await db.exec(`
      with stamp as (
        insert into public.transactions
          (user_id, account_id, type, amount, currency_code, date, subcategory_id, status, card_period_id)
        select '${USER}', '${f.cardId}', 'expense', 27.86, 'ARS', '2026-11-19', s.id, 'pending', '${f.periodId}'
          from public.subcategories s where s.canonical_name = 'impuesto-de-sellos'
        returning id
      ), debit as (
        insert into public.transactions (user_id, account_id, type, amount, currency_code, date, fx_rate_to_ars)
        values ('${USER}', '${f.arsAccountId}', 'expense', 39443.55, 'ARS', '${TODAY}', 1649)
        returning id
      ), legs as (
        insert into public.period_payments
          (period_id, transaction_id, payment_group_id, settles_currency, settles_amount, fx_rate_to_ars, stamp_tax_transaction_id)
        select '${f.periodId}', debit.id, gen_random_uuid(), 'ARS', 27884.06, null, stamp.id from debit, stamp
        returning payment_group_id, transaction_id
      )
      insert into public.period_payments
        (period_id, transaction_id, payment_group_id, settles_currency, settles_amount, fx_rate_to_ars)
      select '${f.periodId}', transaction_id, payment_group_id, 'USD', 7.01, 1649 from legs;
      update public.transactions set status = 'paid' where card_period_id = '${f.periodId}';
    `)

    const result = await revert(f.periodId)
    expect(result.stamp_tax).toBe('deleted')
    expect(result.charges_deleted).toBe(0)
    expect(await taxRows(f.periodId)).toEqual([])
    expect(await pending(f.periodId)).toEqual({ ARS: '27856.20', USD: '7.01' })
  })

  it('does not fail when a tax was deleted by hand before undoing', async () => {
    const f = await seedBbvaStatement(db)
    await pay(f.periodId, payInPesos(f, 33808.87), BBVA_CHARGES)

    await db.query(
      `delete from public.transactions t using public.period_payment_charges c
        where c.transaction_id = t.id and c.period_id = $1 and c.kind = 'vat_digital_services'`,
      [f.periodId],
    )
    const { rows: links } = await db.query(
      `select kind from public.period_payment_charges where period_id = $1`,
      [f.periodId],
    )
    expect(links).toHaveLength(4)

    const result = await revert(f.periodId)
    expect(result.charges_deleted).toBe(4)
    expect(await taxRows(f.periodId)).toEqual([])
  })
})

describe('0079 · schema guarantees', () => {
  it('rejects a dollar tax rate on an account that is not a card', async () => {
    await expect(
      db.query(
        `insert into public.accounts (user_id, name, type, income_tax_perception_rate)
         values ($1, 'Caja', 'bank', 0.3)`,
        [USER],
      ),
    ).rejects.toThrow(/chk_credit_columns_only_for_credit/)
  })

  it('does not let a client write a charge link directly', async () => {
    const f = await seedBbvaStatement(db)
    const { rows } = await db.query<{ id: string }>(
      `select id from public.transactions where card_period_id = $1 limit 1`,
      [f.periodId],
    )
    await expect(
      asUser(db, () =>
        db.query(
          `insert into public.period_payment_charges (period_id, payment_group_id, transaction_id, kind)
           values ($1, gen_random_uuid(), $2, 'stamp_ars')`,
          [f.periodId, rows[0]!.id],
        ),
      ),
    ).rejects.toThrow(/permission denied|row-level security/)
  })

  it('can be applied twice without duplicating the tax subcategories', async () => {
    await db.exec(MIGRATION_0079)
    const { rows } = await db.query<{ n: number }>(
      `select count(*)::int as n from public.subcategories
        where canonical_name in ('percepcion-ganancias', 'iva-servicios-digitales', 'percepcion-iibb')`,
    )
    expect(rows[0]!.n).toBe(3)
  })
})
