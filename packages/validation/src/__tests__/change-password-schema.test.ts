import { describe, expect, it } from 'vitest'

import { changePasswordSchema } from '../auth'

const valid = { currentPassword: 'vieja1234', password: 'nueva1234', confirmPassword: 'nueva1234' }

const errorsOf = async (input: object) => {
  try {
    await changePasswordSchema.validate(input, { abortEarly: false })
    return []
  } catch (error) {
    return (error as { errors: string[] }).errors
  }
}

describe('changePasswordSchema', () => {
  it('accepts a new password different from the current one', async () => {
    expect(await errorsOf(valid)).toEqual([])
  })

  it('rejects a new password equal to the current one', async () => {
    expect(
      await errorsOf({ ...valid, password: 'vieja1234', confirmPassword: 'vieja1234' }),
    ).toContain('same_password')
  })
})
