import { describe, expect, it } from 'vitest'
import { clearAccountReturn, peekAccountReturn, rememberAccountReturn } from '../src/account-return'

describe('account return', () => {
  it('hands the state back only to the screen that was left, until cleared', () => {
    rememberAccountReturn({ screen: 'months', currency: 'USD', month: '2026-11', list: 'reimb' })
    expect(peekAccountReturn('current')).toBeNull()
    expect(peekAccountReturn('months')).toEqual({ screen: 'months', currency: 'USD', month: '2026-11', list: 'reimb' })
    clearAccountReturn()
    expect(peekAccountReturn('months')).toBeNull()
  })
})
