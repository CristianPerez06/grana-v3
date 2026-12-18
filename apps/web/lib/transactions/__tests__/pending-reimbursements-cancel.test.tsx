// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import esMessages from '@grana/i18n-messages/es.json'
import enMessages from '@grana/i18n-messages/en.json'
import type { PendingReimbursementVM } from '@/lib/transactions/queries'

/**
 * «CANCELAR» A PENDING REIMBURSEMENT ASKS FIRST (#301, finding 2).
 *
 * The web cancelled on the first click while the native app asked, and the
 * spec asks on both. Cancelling is for good: nothing in the app reopens a
 * cancelled reimbursement, so the question says it can't be undone, and no
 * copy promises a way back.
 */

const cancelReimbursement = vi.fn()

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const full = namespace ? `${namespace}.${key}` : key
    return values == null ? full : `${full}(${JSON.stringify(values)})`
  },
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/lib/preferences-context', () => ({ useShowCents: () => false }))
vi.mock('@/app/_actions/reimbursements', () => ({
  confirmReimbursement: vi.fn(),
  cancelReimbursement: (...args: unknown[]) => cancelReimbursement(...args),
}))

const { PendingReimbursementsList } = await import(
  '@/lib/transactions/components/pending-reimbursements-list'
)

const pending: PendingReimbursementVM = {
  id: 'r1',
  target: 'account',
  estimatedAmount: 2000,
  currencyCode: 'ARS',
  accountId: 'a1',
  accountName: 'Banco',
  cardPeriodId: null,
  categoryName: null,
  categoryCanonicalName: null,
  categoryIsSystem: false,
  categoryIcon: null,
  categoryColor: null,
  expenseDescription: 'Súper con promo',
  expenseDate: '2026-12-10',
}

const T = 'transactions.reimbursement'

const renderList = (onResolved = vi.fn()) => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PendingReimbursementsList pending={[pending]} todayISO="2026-12-18" onResolved={onResolved} />
    </QueryClientProvider>,
  )
  return onResolved
}

const pressCancel = () => fireEvent.click(screen.getByRole('button', { name: `${T}.cancel` }))
const question = () => screen.queryByRole('dialog', { name: `${T}.pending.cancel_confirm_title` })

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  cancelReimbursement.mockReset().mockResolvedValue({ ok: true })
})
afterEach(cleanup)

describe('«Cancelar» on a pending reimbursement (web)', () => {
  it('asks first, says it cannot be undone, and cancels nothing yet', () => {
    renderList()
    pressCancel()

    expect(question()).not.toBeNull()
    expect(screen.getByText(`${T}.pending.cancel_confirm_message`)).toBeTruthy()
    expect(cancelReimbursement).not.toHaveBeenCalled()
  })

  it('the way out says «Volver», never «Cancelar» next to «Sí, cancelar»', () => {
    renderList()
    pressCancel()

    const dialog = question()!
    const labels = Array.from(dialog.querySelectorAll('button')).map((b) => b.textContent)
    expect(labels).toEqual(['common.back', `${T}.pending.cancel_confirm_cta`])
  })

  it('«Sí, cancelar» cancels it, closes the question and reports it', async () => {
    const onResolved = renderList()
    pressCancel()
    fireEvent.click(screen.getByRole('button', { name: `${T}.pending.cancel_confirm_cta` }))

    await waitFor(() => expect(question()).toBeNull())
    expect(cancelReimbursement).toHaveBeenCalledWith({ id: 'r1' })
    expect(onResolved).toHaveBeenCalledWith(`${T}.pending.cancelled_success`)
  })

  it('«Volver» leaves it pending and cancels nothing', async () => {
    const onResolved = renderList()
    pressCancel()
    fireEvent.click(screen.getByRole('button', { name: 'common.back' }))

    await waitFor(() => expect(question()).toBeNull())
    expect(cancelReimbursement).not.toHaveBeenCalled()
    expect(onResolved).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: `${T}.cancel` })).toBeTruthy()
  })

  it('a rejected cancel keeps the question open, with the reason in it', async () => {
    cancelReimbursement.mockResolvedValue({ ok: false, formError: 'No se pudo cancelar.' })
    const onResolved = renderList()
    pressCancel()
    fireEvent.click(screen.getByRole('button', { name: `${T}.pending.cancel_confirm_cta` }))

    await waitFor(() => expect(screen.getByText('No se pudo cancelar.')).toBeTruthy())
    expect(question()).not.toBeNull()
    expect(onResolved).not.toHaveBeenCalled()
  })
})

describe('no copy promises to bring a cancelled reimbursement back', () => {
  const copies = (messages: typeof esMessages) => [
    messages.transactions.reimbursement.pending.cancel_confirm_message,
    messages.transactions.detail.context.reimbursement_cancelled,
  ]

  it.each([
    ['es', copies(esMessages), /reabr|volver a declarar/i],
    ['en', copies(enMessages as typeof esMessages), /reopen|declare it again/i],
  ])('%s', (_lang, texts, promise) => {
    for (const text of texts) expect(text).not.toMatch(promise)
  })

  it('the question says it cannot be undone', () => {
    expect(esMessages.transactions.reimbursement.pending.cancel_confirm_message).toMatch(
      /no se puede deshacer/i,
    )
    expect(enMessages.transactions.reimbursement.pending.cancel_confirm_message).toMatch(
      /can't be undone/i,
    )
  })
})
