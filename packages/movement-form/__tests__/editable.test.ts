import { describe, expect, it } from 'vitest'
import { isEditableWithMovementForm } from '../src/editable'

describe('isEditableWithMovementForm', () => {
  it.each(['expense', 'income', 'transfer', 'adjustment', 'exchange'])(
    'edits a %s with the form',
    (type) => {
      expect(isEditableWithMovementForm(type)).toBe(true)
    },
  )

  it.each(['reimbursement', 'settlement'])('never edits a %s with the form', (type) => {
    expect(isEditableWithMovementForm(type)).toBe(false)
  })
})
