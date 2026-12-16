import { describe, expect, it } from 'vitest'
import { isLoadScreen, isMenuSection } from '../tab-bar-visibility'

const seg = (path: string) => ['(app)', '(tabs)', ...path.split('/')]

describe('isLoadScreen', () => {
  it.each([
    'dashboard',
    'activity',
    'home',
    'home/settings',
    'home/cuenta-corriente',
    'accounts',
    'accounts/[id]',
    'cards',
    'cards/[id]',
    'cards/[id]/periods',
    'cards/[id]/periods/[periodId]',
    'savings',
    'settings',
    'settings/categories',
  ])('shows the tab bar on %s', (path) => {
    expect(isLoadScreen(seg(path))).toBe(false)
  })

  it.each([
    'cards/[id]/periods/[periodId]/pay',
    'accounts/[id]/currency',
    'settings/password',
    'home/settle',
  ])('hides the tab bar on %s', (path) => {
    expect(isLoadScreen(seg(path))).toBe(true)
  })
})

describe('isMenuSection', () => {
  it.each(['accounts', 'accounts/[id]', 'cards/[id]/periods', 'savings', 'settings/categories'])(
    'marks Menú on %s',
    (path) => {
      expect(isMenuSection(seg(path))).toBe(true)
    },
  )

  it.each(['dashboard', 'activity', 'home', 'home/settings'])('does not mark Menú on %s', (path) => {
    expect(isMenuSection(seg(path))).toBe(false)
  })
})
