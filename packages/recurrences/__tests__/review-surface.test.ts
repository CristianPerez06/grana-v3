import { describe, expect, it } from 'vitest'
import {
  materializationOutcome,
  resolutionPreview,
  reviewFeedState,
  reviewUrgency,
  reviewAlertTone,
  reviewBackHref,
  reviewScreenHref,
} from '../src/review-surface'

const TODAY = '2026-09-08'

const instance = (over: Record<string, unknown> = {}) =>
  ({
    due_date: '2026-08-23',
    scheduled_date: '2026-09-15',
    account: { id: 'a', name: 'Banco Nación', type: 'bank' },
    destination_account: null,
    recurrence: { movement_type: 'expense' },
    ...over,
  }) as never

describe('reviewAlertTone', () => {
  const due = (due_date: string) => ({ due_date })

  it('is due when an occurrence is already overdue', () => {
    expect(reviewAlertTone([due('2026-08-23')], TODAY)).toBe('due')
  })

  it('is due when an occurrence falls due today', () => {
    expect(reviewAlertTone([due(TODAY)], TODAY)).toBe('due')
  })

  it('is upcoming when every occurrence is still in the future', () => {
    expect(reviewAlertTone([due('2026-09-09'), due('2026-11-23')], TODAY)).toBe('upcoming')
  })

  it('is due when an overdue one sits beside a future one', () => {
    expect(reviewAlertTone([due('2026-11-23'), due('2026-09-01')], TODAY)).toBe('due')
  })
})

describe('review screen navigation', () => {
  it('the alert remembers where the user was', () => {
    expect(reviewScreenHref('dashboard')).toBe('/transactions/recurring/review?from=dashboard')
  })

  it('back returns to the surface the alert was on', () => {
    expect(reviewBackHref('dashboard')).toBe('/dashboard')
    expect(reviewBackHref('transactions')).toBe('/transactions')
    expect(reviewBackHref('hub')).toBe('/transactions/recurring')
  })

  it('without a known origin, back goes to the hub', () => {
    expect(reviewBackHref(undefined)).toBe('/transactions/recurring')
    expect(reviewBackHref(null)).toBe('/transactions/recurring')
    expect(reviewBackHref('https://evil.example')).toBe('/transactions/recurring')
  })
})

describe('reviewUrgency', () => {
  it('counts the days something has been overdue', () => {
    expect(reviewUrgency('2026-09-01', TODAY)).toEqual({ kind: 'overdue', days: 7 })
  })

  it('names today', () => {
    expect(reviewUrgency(TODAY, TODAY)).toEqual({ kind: 'due_today' })
  })

  it('counts the days until it falls due', () => {
    expect(reviewUrgency('2026-09-10', TODAY)).toEqual({ kind: 'due_in', days: 2 })
  })
})

describe('resolutionPreview', () => {
  it('dates the movement by the VENCIMIENTO, not by a legacy date', () => {
    // `scheduled_date` on this fixture is 2026-09-15 — the shape a resolved row
    // takes when an old client overwrites it. Reading it as the vencimiento is
    // what let an August cuota be shown as September's.
    expect(resolutionPreview(instance())).toEqual({
      kind: 'expense',
      date: '2026-08-23',
      account: 'Banco Nación',
      destination: null,
    })
  })

  it('names an income as an income', () => {
    expect(resolutionPreview(instance({ recurrence: { movement_type: 'income' } })).kind).toBe(
      'income',
    )
  })

  it('carries both ends of a transfer', () => {
    const preview = resolutionPreview(
      instance({
        recurrence: { movement_type: 'transfer' },
        destination_account: { id: 'b', name: 'Caja', type: 'cash' },
      }),
    )
    expect(preview.kind).toBe('transfer')
    expect(preview.destination).toBe('Caja')
  })

  it('survives an archived account without an embed', () => {
    expect(resolutionPreview(instance({ account: null })).account).toBeNull()
  })
})

describe('materializationOutcome', () => {
  it('reports a failure, whatever else the run said', () => {
    expect(materializationOutcome({ remaining: 0, error: 'boom' })).toEqual({ kind: 'failed' })
    expect(materializationOutcome({ remaining: 12, error: 'boom' })).toEqual({ kind: 'failed' })
  })

  it('reports what is left to rebuild', () => {
    expect(materializationOutcome({ remaining: 12, error: null })).toEqual({
      kind: 'remaining',
      count: 12,
    })
  })

  it('says nothing only when there is nothing to say', () => {
    expect(materializationOutcome({ remaining: 0, error: null })).toEqual({ kind: 'quiet' })
  })
})

describe('reviewFeedState', () => {
  it('distinguishes a FAILED read from an empty one', () => {
    // The defect: `data ?? []` turned a failed read into an empty list, and the
    // block vanished — telling the user they have nothing to review when the
    // truth is that nobody knows.
    expect(reviewFeedState({ isPending: false, error: new Error('x'), data: undefined })).toEqual({
      kind: 'unreadable',
    })
    expect(reviewFeedState({ isPending: false, error: null, data: [] })).toEqual({ kind: 'empty' })
  })

  it('KEEPS the rows when a refetch fails over cached data', () => {
    // A transient failure must not make vencimientos the user was already
    // looking at disappear. They stay, with the "may be out of date" notice
    // above them — stale and honest beats gone.
    expect(reviewFeedState({ isPending: false, error: new Error('x'), data: [{}] })).toEqual({
      kind: 'list',
      refreshFailed: true,
    })
  })

  it('an EMPTY cached list plus a failure is still unreadable', () => {
    // "No tenés nada por revisar" is a claim, and a failed read cannot support
    // it — there is nothing on screen to preserve, so this stays an error.
    expect(reviewFeedState({ isPending: false, error: new Error('x'), data: [] })).toEqual({
      kind: 'unreadable',
    })
  })

  it('is loading until the first answer arrives', () => {
    expect(reviewFeedState({ isPending: true, error: null, data: undefined })).toEqual({
      kind: 'loading',
    })
  })

  it('has a list when there is something in it', () => {
    expect(reviewFeedState({ isPending: false, error: null, data: [{}] })).toEqual({
      kind: 'list',
      refreshFailed: false,
    })
  })
})
