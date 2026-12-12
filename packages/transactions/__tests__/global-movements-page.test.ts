import { describe, expect, it } from 'vitest'
import type { GranaDbClient } from '@grana/backend'
import { getGlobalMovementsPage } from '../src/queries'
import type { TransactionWithDetails } from '../src/types'

// Spec `transactions` — «El listado global está paginado». Actividad scrolls
// forever: each page is asked once by offset, and whether more rows remain
// comes from the RPC's limit+1 lookahead alone, with no ceiling.

const row = (i: number): TransactionWithDetails =>
  ({
    id: `tx-${i}`,
    user_id: 'me',
    date: '2020-01-10',
    created_at: '2020-01-10T12:00:00Z',
    type: 'expense',
    amount: 1000,
    currency_code: 'ARS',
    description: `Gasto ${i}`,
    account_id: 'acc',
    category_id: null,
    subcategory_id: null,
    is_parent: false,
    is_shared: false,
    category: null,
    subcategory: null,
    destination_account: null,
    source_account: null,
    period_payments: [],
  }) as unknown as TransactionWithDetails

/** A fake that serves `total` rows the way `get_movements_page` does: limit+1 from offset. */
function fakeClient(total: number) {
  const calls: Array<{ p_limit: number; p_offset: number }> = []
  const client = {
    rpc: async (fn: string, args: { p_limit: number; p_offset: number }) => {
      if (fn !== 'get_movements_page') throw new Error(`unexpected rpc: ${fn}`)
      calls.push({ p_limit: args.p_limit, p_offset: args.p_offset })
      const end = Math.min(total, args.p_offset + args.p_limit + 1)
      const data = Array.from({ length: Math.max(0, end - args.p_offset) }, (_, k) => row(args.p_offset + k))
      return { data, error: null }
    },
  } as unknown as GranaDbClient
  return { client, calls }
}

describe('getGlobalMovementsPage', () => {
  it('past the old 500-row ceiling it still reports more rows and the next offset', async () => {
    const { client, calls } = fakeClient(2000)
    const page = await getGlobalMovementsPage(client, { limit: 50, offset: 600 })
    expect(calls).toEqual([{ p_limit: 50, p_offset: 600 }])
    expect(page.movements).toHaveLength(50)
    expect(page.movements[0].id).toBe('tx-600')
    expect(page.hasMore).toBe(true)
    expect(page.nextOffset).toBe(650)
  })

  it('the last page says there is nothing left', async () => {
    const { client } = fakeClient(620)
    const page = await getGlobalMovementsPage(client, { limit: 50, offset: 600 })
    expect(page.movements).toHaveLength(20)
    expect(page.hasMore).toBe(false)
    expect(page.nextOffset).toBe(620)
  })
})
