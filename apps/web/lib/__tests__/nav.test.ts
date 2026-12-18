import { describe, expect, it } from 'vitest'
import { isLoadScreen, isMenuSection } from '../nav'

describe('isLoadScreen', () => {
  it.each([
    '/accounts',
    '/accounts/abc',
    '/cards/abc/periods',
    '/cards/abc/periods/p1',
    '/settings',
    '/settings/categories',
    '/shared',
    '/shared/settings',
    '/shared/current-account',
    '/savings',
    '/dashboard',
    '/activity',
    '/activity/recurring/r1',
  ])('shows the tab bar on %s', (path) => {
    expect(isLoadScreen(path)).toBe(false)
  })

  it.each([
    '/cards/abc/periods/p1/pay',
    '/settings/password',
    '/shared/settle',
    '/shared/settle/',
  ])('hides the tab bar on %s', (path) => {
    expect(isLoadScreen(path)).toBe(true)
  })
})

describe('isMenuSection', () => {
  it.each(['/accounts', '/accounts/abc', '/cards/abc/periods', '/savings', '/settings/categories'])(
    'marks Menú on %s',
    (path) => {
      expect(isMenuSection(path)).toBe(true)
    },
  )

  it.each(['/dashboard', '/activity', '/shared', '/shared/settings', '/accountsx'])(
    'does not mark Menú on %s',
    (path) => {
      expect(isMenuSection(path)).toBe(false)
    },
  )
})
