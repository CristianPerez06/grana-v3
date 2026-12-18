import { describe, expect, it } from 'vitest'
import type { GranaDbClient } from '@grana/backend'
import { getTopRecurrenceSuggestion } from '../src/queries'

/**
 * Spec `recurring-rules` — «El sistema puede sugerir recurrencias por patrones
 * repetidos». The movements already linked to a rule are not evidence of a new
 * pattern, and that fact comes WITH each movement (the confirmed occurrence
 * embedded through its FK): the read never sends the history's ids back. It
 * used to, with six months of ids in the address, until the server refused the
 * request and the suggestion went on as if nothing were linked.
 */

type Rows = Record<string, { data: unknown; error: unknown }>

const fakeClient = (rows: Rows) => {
  const tables: string[] = []
  const inColumns: string[] = []
  const client = {
    from: (table: string) => {
      tables.push(table)
      const result = rows[table] ?? { data: [], error: null }
      const chain: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'gte', 'is', 'order']) chain[m] = () => chain
      chain.in = (column: string) => {
        inColumns.push(`${table}.${column}`)
        return chain
      }
      chain.maybeSingle = async () => ({ data: null, error: null })
      chain.then = (resolve: (v: unknown) => unknown) => resolve(result)
      return chain
    },
  } as unknown as GranaDbClient
  return { client, tables, inColumns }
}

// Six monthly payments of the same Netflix: a clear pattern.
const netflix = (linked: boolean) =>
  ['2026-06-05', '2026-07-05', '2026-08-05', '2026-09-05', '2026-10-05', '2026-11-05'].map((date, i) => ({
    id: `tx-${i}`,
    type: 'expense',
    account_id: 'acc-1',
    transfer_destination_account_id: null,
    category_id: 'cat-1',
    currency_code: 'ARS',
    amount: 9000,
    date,
    description: 'Netflix',
    recurrence_instance: linked ? [{ id: `ri-${i}` }] : [],
  }))

describe('getTopRecurrenceSuggestion — linked movements', () => {
  it('suggests a pattern of movements no rule has confirmed', async () => {
    const { client } = fakeClient({ transactions: { data: netflix(false), error: null } })
    expect(await getTopRecurrenceSuggestion(client, 'user-1')).not.toBeNull()
  })

  it('does not suggest a pattern whose movements already confirmed a rule, without sending their ids', async () => {
    const { client, tables, inColumns } = fakeClient({ transactions: { data: netflix(true), error: null } })
    expect(await getTopRecurrenceSuggestion(client, 'user-1')).toBeNull()
    expect(tables).not.toContain('recurrence_instances')
    expect(inColumns).not.toContain('transactions.id')
  })

  it('suggests nothing when the history cannot be read', async () => {
    const { client } = fakeClient({ transactions: { data: null, error: { message: 'boom' } } })
    expect(await getTopRecurrenceSuggestion(client, 'user-1')).toBeNull()
  })
})
