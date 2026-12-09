import { beforeEach, describe, expect, it, vi } from 'vitest'

const session = vi.fn()
vi.mock('@/lib/backend/server', () => ({ currentSession: () => session() }))
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`)
  },
}))

const { requireUserId, redirectIfAuthenticated } = await import('../guards')

describe('guards', () => {
  beforeEach(() => session.mockReset())

  it('requireUserId sends a visitor without a session to the login', async () => {
    session.mockResolvedValue(null)
    await expect(requireUserId()).rejects.toThrow('redirect:/login')
  })

  it('requireUserId returns the id of the session', async () => {
    session.mockResolvedValue({ user: { id: 'u1', email: 'a@b.c' } })
    await expect(requireUserId()).resolves.toBe('u1')
  })

  it('redirectIfAuthenticated keeps a signed-in person out of the auth screens', async () => {
    session.mockResolvedValue({ user: { id: 'u1' } })
    await expect(redirectIfAuthenticated()).rejects.toThrow('redirect:/dashboard')
    session.mockResolvedValue(null)
    await expect(redirectIfAuthenticated()).resolves.toBeUndefined()
  })
})
