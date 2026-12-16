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
    '/shared/cuenta-corriente',
    '/savings',
    '/dashboard',
    '/activity',
    '/activity/recurring/r1',
  ])('shows the tab bar on %s', (path) => {
    expect(isLoadScreen(path)).toBe(false)
  })

  it.each([
    '/accounts/new',
    '/accounts/abc/edit',
    '/cards/new',
    '/cards/abc/edit',
    '/cards/abc/periods/p1/pay',
    '/settings/password',
    '/settings/categories/new',
    '/settings/categories/c1/subcategories/new',
    '/activity/t1/edit',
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
