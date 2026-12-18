import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Where the app lands someone, and above all where it does NOT: a profile read
 * that failed must never send a person who finished onboarding back to the
 * wizard (#297). `./backend` is a double — the real one builds a client.
 */

type ProfileResult = {
  data: { onboarding_completed_at: string | null } | null
  error: { message: string } | null
}

const backend = vi.hoisted(() => ({
  account: null as { id: string } | null,
  result: { data: null, error: null } as ProfileResult,
}))

vi.mock('../backend', () => {
  const query = {
    select: () => query,
    eq: () => query,
    maybeSingle: () => Promise.resolve(backend.result),
  }
  return {
    storedAccount: () => Promise.resolve(backend.account),
    db: { from: () => query },
  }
})

const { landingFor } = await import('../landing')

describe('landingFor', () => {
  beforeEach(() => {
    backend.account = { id: 'user-1' }
    backend.result = { data: null, error: null }
  })

  it('sends someone with no session to the login', async () => {
    backend.account = null
    expect(await landingFor()).toBe('/(auth)/login')
  })

  it('sends someone whose profile says onboarding is unfinished to the wizard', async () => {
    backend.result = { data: { onboarding_completed_at: null }, error: null }
    expect(await landingFor()).toBe('/(onboarding)/welcome')
  })

  it('sends someone who finished onboarding to the dashboard', async () => {
    backend.result = { data: { onboarding_completed_at: '2026-06-01T12:00:00Z' }, error: null }
    expect(await landingFor()).toBe('/(app)/dashboard')
  })

  it('does not send anyone to the wizard when the profile read failed', async () => {
    backend.result = { data: null, error: { message: 'PT503' } }
    expect(await landingFor()).toBe('/(app)/dashboard')
  })

  it('does not send anyone to the wizard when the read came back without a row', async () => {
    backend.result = { data: null, error: null }
    expect(await landingFor()).toBe('/(app)/dashboard')
  })
})
