import { describe, expect, it } from 'vitest'
import {
  materializationOutcome,
  resolutionPreview,
  reviewFeedState,
  reviewUrgency,
  reviewAlertTone,
  reviewBackHref,
  reviewScreenHref,
  reviewInboxState,
  reviewInboxAllClear,
  reviewInboxLabel,
  legacyReviewRedirectHref,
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
  it('the button remembers where the user was', () => {
    expect(reviewScreenHref('dashboard')).toBe('/activity/review?from=dashboard')
  })

  it('back returns to the surface the button was on', () => {
    expect(reviewBackHref('dashboard')).toBe('/dashboard')
    expect(reviewBackHref('transactions')).toBe('/activity')
    expect(reviewBackHref('hub')).toBe('/activity/recurring')
  })

  it('without a known origin, back goes to Actividad', () => {
    expect(reviewBackHref(undefined)).toBe('/activity')
    expect(reviewBackHref(null)).toBe('/activity')
    expect(reviewBackHref('https://evil.example')).toBe('/activity')
  })

  it('the old route redirects keeping a known origin', () => {
    expect(legacyReviewRedirectHref('hub')).toBe('/activity/review?from=hub')
    expect(legacyReviewRedirectHref(undefined)).toBe('/activity/review')
    expect(legacyReviewRedirectHref('https://evil.example')).toBe('/activity/review')
  })
})

describe('reviewInboxState', () => {
  const read = <T,>(data: T[] | undefined, error: unknown = null) => ({
    isPending: data === undefined && error == null,
    error,
    data,
  })
  const suggestion = (data: unknown = null, error: unknown = null) => ({
    isPending: false,
    error,
    data,
  })
  const at = (due_date: string) => ({ due_date })
  const today = '2026-12-12'

  it('adds vencimientos and reimbursements, never suggestions', () => {
    const state = reviewInboxState(
      {
        instances: read([at('2026-12-01'), at('2026-12-20')]),
        reimbursements: read([{}]),
        suggestion: suggestion({ fingerprint: 'x' }),
      },
      today,
    )
    expect(state).toEqual({ kind: 'count', total: 3, instances: 2, reimbursements: 1, tone: 'due' })
  })

  it('a vencimiento that already arrived makes it due', () => {
    const state = reviewInboxState(
      { instances: read([at('2026-12-11')]), reimbursements: read([]), suggestion: suggestion() },
      today,
    )
    expect(state).toMatchObject({ kind: 'count', tone: 'due' })
  })

  it('a reimbursement alone is never due', () => {
    const state = reviewInboxState(
      { instances: read([]), reimbursements: read([{ date: '2026-11-02' }]), suggestion: suggestion() },
      today,
    )
    expect(state).toEqual({ kind: 'count', total: 1, instances: 0, reimbursements: 1, tone: 'upcoming' })
  })

  it('with everything in the future it is neutral', () => {
    const state = reviewInboxState(
      { instances: read([at('2026-11-23')]), reimbursements: read([]), suggestion: suggestion() },
      '2026-10-07',
    )
    expect(state).toMatchObject({ kind: 'count', total: 1, tone: 'upcoming' })
  })

  it('with only a suggestion it is the bare icon', () => {
    const state = reviewInboxState(
      { instances: read([]), reimbursements: read([]), suggestion: suggestion({ fingerprint: 'x' }) },
      today,
    )
    expect(state).toEqual({ kind: 'suggestion-only' })
  })

  it('with nothing at all it is hidden', () => {
    expect(
      reviewInboxState(
        { instances: read([]), reimbursements: read([]), suggestion: suggestion() },
        today,
      ),
    ).toEqual({ kind: 'hidden' })
  })

  it('while a money read is pending it is hidden', () => {
    expect(
      reviewInboxState(
        { instances: read(undefined), reimbursements: read([{}]), suggestion: suggestion() },
        today,
      ),
    ).toEqual({ kind: 'hidden' })
  })

  it('a failed money read with nothing cached hides it, even if the other arrived (#258)', () => {
    expect(
      reviewInboxState(
        {
          instances: read([at('2026-12-01'), at('2026-12-02')]),
          reimbursements: read(undefined, new Error('boom')),
          suggestion: suggestion(),
        },
        today,
      ),
    ).toEqual({ kind: 'hidden' })
  })

  it('a failed read with only a suggestion still hides it, never the bare icon', () => {
    expect(
      reviewInboxState(
        {
          instances: read(undefined, new Error('boom')),
          reimbursements: read([]),
          suggestion: suggestion({ id: 's' }),
        },
        today,
      ),
    ).toEqual({ kind: 'hidden' })
  })

  it('once the failed read recovers, the count comes back', () => {
    expect(
      reviewInboxState(
        { instances: read([at('2026-12-01')]), reimbursements: read([]), suggestion: suggestion() },
        today,
      ),
    ).toMatchObject({ kind: 'count', total: 1 })
  })

  it('a failed refresh keeps the cached count', () => {
    const state = reviewInboxState(
      {
        instances: read([at('2026-12-01'), at('2026-12-02')], new Error('timeout')),
        reimbursements: read([{}]),
        suggestion: suggestion(),
      },
      today,
    )
    expect(state).toMatchObject({ kind: 'count', total: 3 })
  })

  it('a failed suggestion read does not touch the button', () => {
    const state = reviewInboxState(
      {
        instances: read([at('2026-12-01')]),
        reimbursements: read([]),
        suggestion: suggestion(undefined, new Error('boom')),
      },
      today,
    )
    expect(state).toMatchObject({ kind: 'count', total: 1, tone: 'due' })
    expect(
      reviewInboxState(
        { instances: read([]), reimbursements: read([]), suggestion: suggestion(undefined, new Error('boom')) },
        today,
      ),
    ).toEqual({ kind: 'hidden' })
  })
})

describe('reviewInboxLabel', () => {
  it('breaks the total down, leaving out what is zero', () => {
    expect(
      reviewInboxLabel({ kind: 'count', total: 3, instances: 2, reimbursements: 1, tone: 'due' }),
    ).toEqual({ key: 'review_inbox.aria.both', params: { total: 3, instances: 2, reimbursements: 1 } })
    expect(
      reviewInboxLabel({ kind: 'count', total: 2, instances: 0, reimbursements: 2, tone: 'upcoming' }),
    ).toMatchObject({ key: 'review_inbox.aria.reimbursements' })
    expect(
      reviewInboxLabel({ kind: 'count', total: 1, instances: 1, reimbursements: 0, tone: 'upcoming' }),
    ).toMatchObject({ key: 'review_inbox.aria.instances' })
  })

  it('names the suggestion-only state, and nothing when hidden', () => {
    expect(reviewInboxLabel({ kind: 'suggestion-only' })).toEqual({ key: 'review_inbox.aria.suggestion' })
    expect(reviewInboxLabel({ kind: 'hidden' })).toBeNull()
  })
})

describe('reviewInboxAllClear', () => {
  const ok = (data: unknown[]) => ({ isPending: false, error: null, data })
  it('only when both money reads arrived empty', () => {
    expect(reviewInboxAllClear({ instances: ok([]), reimbursements: ok([]) })).toBe(true)
    expect(reviewInboxAllClear({ instances: ok([]), reimbursements: ok([{}]) })).toBe(false)
    expect(
      reviewInboxAllClear({
        instances: ok([]),
        reimbursements: { isPending: false, error: new Error('x'), data: undefined },
      }),
    ).toBe(false)
    expect(
      reviewInboxAllClear({
        instances: { isPending: true, error: null, data: undefined },
        reimbursements: ok([]),
      }),
    ).toBe(false)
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
  it('never reports a failure: the header carries no error notice (#258)', () => {
    const failed = { remaining: 0, error: 'boom' }
    expect(materializationOutcome(failed)).toEqual({ kind: 'quiet' })
  })

  it('keeps what the last working run owed, even after a failed one', () => {
    const failedContinuation = { remaining: 12, error: 'boom' }
    expect(materializationOutcome(failedContinuation)).toEqual({ kind: 'remaining', count: 12 })
  })

  it('reports what is left to rebuild', () => {
    expect(materializationOutcome({ remaining: 12 })).toEqual({
      kind: 'remaining',
      count: 12,
    })
  })

  it('says nothing only when there is nothing to say', () => {
    expect(materializationOutcome({ remaining: 0 })).toEqual({ kind: 'quiet' })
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
